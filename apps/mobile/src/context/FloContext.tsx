import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CyclePrediction, DailyLogEntry, predictCycleLocal, todayIso } from '@/ml/localPredictor';
import {
  LocalStoreSnapshot,
  UserSettingsState,
  loadLocalSnapshot,
  saveLocalSnapshot,
  wipeLocalSnapshot,
} from '@/storage/localDb';

interface FloContextValue {
  loaded: boolean;
  snapshot: LocalStoreSnapshot;
  prediction: CyclePrediction;
  logPeriodStart: (isoDate: string) => Promise<void>;
  removePeriodStart: (isoDate: string) => Promise<void>;
  saveDailyLog: (entry: DailyLogEntry) => Promise<void>;
  deleteDailyLog: (isoDate: string) => Promise<void>;
  updateSettings: (patch: Partial<UserSettingsState>) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const FloContext = createContext<FloContextValue | null>(null);

export function FloProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [snapshot, setSnapshot] = useState<LocalStoreSnapshot>({
    settings: {
      onboarded: false,
      goal: 'track_cycle',
      age_band: '20_29',
      typical_cycle_length: 29,
      anonymous_mode: true,
      anon_id: 'anon_init',
      llm_provider: 'offline',
    },
    periodStarts: [],
    dailyLogs: {},
  });

  useEffect(() => {
    loadLocalSnapshot().then((data) => {
      setSnapshot(data);
      setLoaded(true);
    });
  }, []);

  const prediction = useMemo(() => {
    return predictCycleLocal(snapshot.periodStarts, {
      ageBand: snapshot.settings.age_band,
      typicalCycleLength: snapshot.settings.typical_cycle_length,
      logs: Object.values(snapshot.dailyLogs),
      today: todayIso(),
    });
  }, [snapshot]);

  const persist = async (next: LocalStoreSnapshot) => {
    setSnapshot(next);
    await saveLocalSnapshot(next);
  };

  const logPeriodStart = async (isoDate: string) => {
    const nextStarts = Array.from(new Set([...snapshot.periodStarts, isoDate])).sort();
    await persist({ ...snapshot, periodStarts: nextStarts });
  };

  const removePeriodStart = async (isoDate: string) => {
    const nextStarts = snapshot.periodStarts.filter((d) => d !== isoDate);
    await persist({ ...snapshot, periodStarts: nextStarts });
  };

  const saveDailyLog = async (entry: DailyLogEntry) => {
    await persist({
      ...snapshot,
      dailyLogs: {
        ...snapshot.dailyLogs,
        [entry.log_date]: entry,
      },
    });
  };

  const deleteDailyLog = async (isoDate: string) => {
    const nextLogs = { ...snapshot.dailyLogs };
    delete nextLogs[isoDate];
    const nextStarts = snapshot.periodStarts.filter((d) => d !== isoDate);
    await persist({ ...snapshot, dailyLogs: nextLogs, periodStarts: nextStarts });
  };

  const updateSettings = async (patch: Partial<UserSettingsState>) => {
    await persist({
      ...snapshot,
      settings: { ...snapshot.settings, ...patch },
    });
  };

  const resetAllData = async () => {
    const fresh = await wipeLocalSnapshot();
    setSnapshot(fresh);
  };

  return (
    <FloContext.Provider
      value={{
        loaded,
        snapshot,
        prediction,
        logPeriodStart,
        removePeriodStart,
        saveDailyLog,
        deleteDailyLog,
        updateSettings,
        resetAllData,
      }}
    >
      {children}
    </FloContext.Provider>
  );
}

export function useFlo(): FloContextValue {
  const ctx = useContext(FloContext);
  if (!ctx) throw new Error('useFlo must be used inside FloProvider');
  return ctx;
}
