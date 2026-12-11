export interface CyclePrediction {
  predicted_period_start: string;
  predicted_cycle_length: number;
  cycle_length_std: number;
  confidence_window_days: number;
  ovulation_date: string;
  fertile_window_start: string;
  fertile_window_end: string;
  pms_window_start: string;
  current_cycle_day: number;
  current_phase: 'menstrual' | 'follicular' | 'ovulation' | 'luteal';
  missed_log_detected: boolean;
  biomarker_ovulation_adjusted: boolean;
}

export interface DailyLogEntry {
  log_date: string; // YYYY-MM-DD
  symptoms: string[];
  moods: string[];
  lifestyle: string[];
  flow?: string | null;
  bbt_celsius?: number | null;
  cervical_mucus?: string | null;
  lh_test?: string | null;
  water_ml?: number | null;
  sleep_hours?: number | null;
  notes?: string | null;
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffDays(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((da - db) / 86400000);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const PRIORS: Record<string, [number, number]> = {
  under_20: [30.5, 4.2],
  '20_29': [29.4, 3.1],
  '30_39': [28.6, 2.8],
  '40_49': [27.9, 3.8],
  '50_plus': [31.0, 5.5],
};

export function predictCycleLocal(
  periodStarts: string[],
  options?: {
    ageBand?: string;
    typicalCycleLength?: number;
    logs?: DailyLogEntry[];
    today?: string;
  }
): CyclePrediction {
  const today = options?.today ?? todayIso();
  const [rawPriorMean, priorStd] = PRIORS[options?.ageBand ?? ''] ?? [29.3, 3.2];
  const priorMean =
    options?.typicalCycleLength && options.typicalCycleLength >= 21 && options.typicalCycleLength <= 45
      ? options.typicalCycleLength
      : rawPriorMean;

  const sorted = Array.from(new Set(periodStarts)).sort();
  const lastStart = sorted.length > 0 ? sorted[sorted.length - 1] : addDays(today, -7);

  const rawLengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    rawLengths.push(diffDays(sorted[i], sorted[i - 1]));
  }

  let missedDetected = false;
  const cleaned: number[] = [];
  for (const len of rawLengths) {
    if (len < 15) continue;
    const ratio = len / Math.max(priorMean, 21);
    if (ratio >= 1.75 && ratio <= 4.5) {
      const k = Math.max(2, Math.round(ratio));
      const split = len / k;
      if (split >= 20 && split <= 42) {
        for (let j = 0; j < k; j++) cleaned.push(split);
        missedDetected = true;
        continue;
      }
    }
    cleaned.push(len);
  }

  let postMean = priorMean;
  let postStd = priorStd;
  if (cleaned.length > 0) {
    const n = cleaned.length;
    const mean = cleaned.reduce((a, b) => a + b, 0) / n;
    const variance =
      n > 1
        ? cleaned.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (n - 1)
        : priorStd ** 2;
    const obsVar = Math.max(variance, 2.25);
    const priorVar = priorStd ** 2;
    const postVar = 1 / (1 / priorVar + n / obsVar);
    postMean = Number((postVar * (priorMean / priorVar + (mean * n) / obsVar)).toFixed(1));
    postStd = Number(Math.min(Math.max(Math.sqrt(postVar + obsVar * 0.5), 1.2), 6.5).toFixed(1));
  }

  const predLenInt = Math.max(21, Math.min(45, Math.round(postMean)));
  let predictedStart = addDays(lastStart, predLenInt);
  while (predictedStart <= today) {
    predictedStart = addDays(predictedStart, predLenInt);
  }

  let ovulationDate = addDays(predictedStart, -14);
  let bioAdjusted = false;

  const recentBio = (options?.logs ?? [])
    .filter((l) => l.log_date >= lastStart)
    .sort((a, b) => a.log_date.localeCompare(b.log_date));

  const lhPeak = recentBio.filter((l) => l.lh_test === 'peak').pop();
  if (lhPeak) {
    ovulationDate = addDays(lhPeak.log_date, 1);
    bioAdjusted = true;
  } else {
    const bbtLogs = recentBio.filter((l) => typeof l.bbt_celsius === 'number');
    for (let i = 3; i < bbtLogs.length; i++) {
      const base =
        ((bbtLogs[i - 3].bbt_celsius ?? 0) +
          (bbtLogs[i - 2].bbt_celsius ?? 0) +
          (bbtLogs[i - 1].bbt_celsius ?? 0)) /
        3;
      if ((bbtLogs[i].bbt_celsius ?? 0) - base >= 0.25) {
        ovulationDate = addDays(bbtLogs[i].log_date, -1);
        bioAdjusted = true;
        break;
      }
    }
    if (!bioAdjusted) {
      const ew = recentBio.filter((l) => l.cervical_mucus === 'egg_white' || l.cervical_mucus === 'watery').pop();
      if (ew) {
        ovulationDate = ew.log_date;
        bioAdjusted = true;
      }
    }
  }

  const fertileStart = addDays(ovulationDate, -4);
  const fertileEnd = addDays(ovulationDate, 1);
  const pmsStart = addDays(predictedStart, -5);
  const currentCycleDay = Math.max(1, diffDays(today, lastStart) + 1);

  let currentPhase: CyclePrediction['current_phase'] = 'luteal';
  if (currentCycleDay <= 5) currentPhase = 'menstrual';
  else if (today >= fertileStart && today <= fertileEnd) currentPhase = 'ovulation';
  else if (today < fertileStart) currentPhase = 'follicular';

  return {
    predicted_period_start: predictedStart,
    predicted_cycle_length: postMean,
    cycle_length_std: postStd,
    confidence_window_days: Math.max(1, Math.min(5, Math.round(postStd))),
    ovulation_date: ovulationDate,
    fertile_window_start: fertileStart,
    fertile_window_end: fertileEnd,
    pms_window_start: pmsStart,
    current_cycle_day: currentCycleDay,
    current_phase: currentPhase,
    missed_log_detected: missedDetected,
    biomarker_ovulation_adjusted: bioAdjusted,
  };
}
