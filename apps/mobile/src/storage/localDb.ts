import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { DailyLogEntry } from '@/ml/localPredictor';

export interface UserSettingsState {
  onboarded: boolean;
  goal: string;
  age_band: string;
  typical_cycle_length: number;
  anonymous_mode: boolean;
  anon_id: string;
  llm_provider: 'gemini' | 'ollama' | 'offline';
}

export interface LocalStoreSnapshot {
  settings: UserSettingsState;
  periodStarts: string[];
  dailyLogs: Record<string, DailyLogEntry>;
}

const STORAGE_KEY = 'flo_rec_local_store_v1';
const SECURE_KEY_NAME = 'flo_rec_device_secret_v1';

const DEFAULT_SNAPSHOT: LocalStoreSnapshot = {
  settings: {
    onboarded: false,
    goal: 'track_cycle',
    age_band: '20_29',
    typical_cycle_length: 29,
    anonymous_mode: true,
    anon_id: `anon_${Math.random().toString(36).slice(2, 12)}`,
    llm_provider: 'offline',
  },
  periodStarts: [],
  dailyLogs: {},
};

export async function ensureDeviceKey(): Promise<string> {
  if (Platform.OS === 'web') {
    const existing = globalThis.localStorage?.getItem(SECURE_KEY_NAME);
    if (existing) return existing;
    const generated = `web_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    globalThis.localStorage?.setItem(SECURE_KEY_NAME, generated);
    return generated;
  }
  const existing = await SecureStore.getItemAsync(SECURE_KEY_NAME);
  if (existing) return existing;
  const generated = `dev_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  await SecureStore.setItemAsync(SECURE_KEY_NAME, generated);
  return generated;
}

export async function loadLocalSnapshot(): Promise<LocalStoreSnapshot> {
  await ensureDeviceKey();
  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SNAPSHOT);
    try {
      return { ...DEFAULT_SNAPSHOT, ...JSON.parse(raw) };
    } catch {
      return structuredClone(DEFAULT_SNAPSHOT);
    }
  }
  // Native SQLite storage via expo-sqlite
  const SQLite = await import('expo-sqlite');
  const db = await SQLite.openDatabaseAsync('flo_local.db');
  await db.execAsync(
    'CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);'
  );
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM kv_store WHERE key = ?;',
    [STORAGE_KEY]
  );
  if (!row) return structuredClone(DEFAULT_SNAPSHOT);
  try {
    return { ...DEFAULT_SNAPSHOT, ...JSON.parse(row.value) };
  } catch {
    return structuredClone(DEFAULT_SNAPSHOT);
  }
}

export async function saveLocalSnapshot(snapshot: LocalStoreSnapshot): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(STORAGE_KEY, serialized);
    return;
  }
  const SQLite = await import('expo-sqlite');
  const db = await SQLite.openDatabaseAsync('flo_local.db');
  await db.execAsync(
    'CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);'
  );
  await db.runAsync(
    'INSERT OR REPLACE INTO kv_store (key, value) VALUES (?, ?);',
    [STORAGE_KEY, serialized]
  );
}

export async function wipeLocalSnapshot(): Promise<LocalStoreSnapshot> {
  const fresh = structuredClone(DEFAULT_SNAPSHOT);
  await saveLocalSnapshot(fresh);
  return fresh;
}
