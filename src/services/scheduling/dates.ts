import type { Category, CheckInCadence, DayKey, PlantStatus, TaskKind } from '@/db/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local timestamp `YYYY-MM-DDTHH:mm:ss` (no zone), so its first 10 chars are the local day key. */
export function toLocalStamp(d: Date): string {
  return `${toDayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Local midnight of the day. */
export function fromDayKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Date's own calendar math keeps this correct across DST changes.
export function addDays(key: DayKey, n: number): DayKey {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + n);
  return toDayKey(d);
}

export function daysBetween(from: DayKey, to: DayKey): number {
  const [a, b] = [from, to].map((k) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 86_400_000);
}

export function weekday(key: DayKey): number {
  return fromDayKey(key).getDay();
}

const CADENCE_DAYS: Record<CheckInCadence, number> = { weekly: 7, every3days: 3, daily: 1 };

/** Next photo check-in: healthy follows the setting, watch +2 days, attention daily. No check-in yet → due today. */
export function nextCheckInDate(
  lastCheckIn: DayKey | null,
  status: PlantStatus,
  cadence: CheckInCadence,
  today: DayKey,
): DayKey {
  if (!lastCheckIn) return today;
  const gap = status === 'attention' ? 1 : status === 'watch' ? 2 : CADENCE_DAYS[cadence];
  return addDays(lastCheckIn, gap);
}

/** How many days watering may move earlier / later for each category. */
const TOLERANCE: Record<Category, { early: number; late: number }> = {
  succulent: { early: 1, late: 3 },
  orchid: { early: 1, late: 2 },
  tropical: { early: 1, late: 1 },
  flowering: { early: 1, late: 1 },
  herb: { early: 1, late: 0 },
  fern: { early: 1, late: 0 },
};

/**
 * Moves a watering date onto the nearest chosen care day within the category's tolerance.
 * Succulents prefer later (overwatering is the risk); everything else prefers earlier.
 * Never returns a day before `today`. Returns the original date if no care day fits.
 */
export function snapToCareDay(due: DayKey, careDays: number[], category: Category, today: DayKey): DayKey {
  if (careDays.length === 0 || careDays.includes(weekday(due))) return due;
  const { early, late } = TOLERANCE[category];
  const order = category === 'succulent' ? [1, -1] : [-1, 1];
  for (let d = 1; d <= Math.max(early, late); d++) {
    for (const sign of order) {
      if ((sign < 0 ? early : late) < d) continue;
      const candidate = addDays(due, sign * d);
      if (daysBetween(today, candidate) >= 0 && careDays.includes(weekday(candidate))) return candidate;
    }
  }
  return due;
}

export function relativeDayLabel(key: DayKey, today: DayKey): string {
  const n = daysBetween(today, key);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return n > 0 ? `In ${n} days` : `${-n} days ago`;
}

/** "Dec 12" */
export function formatDay(key: DayKey): string {
  return fromDayKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const TASK_MINUTES: Record<TaskKind, number> = { water: 0.5, plan_step: 1, feed: 1, rotate: 0.25 };

/** Rough effort estimate for the Today summary ("about 2 min"). */
export function estimateMinutes(kinds: TaskKind[]): number {
  if (kinds.length === 0) return 0;
  return Math.max(1, Math.ceil(kinds.reduce((sum, k) => sum + TASK_MINUTES[k], 0)));
}
