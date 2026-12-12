import type { DayKey, Plant, PlantStatus } from '@/db/types';
import { addDays, daysBetween } from '@/services/scheduling/dates';

export interface DayCount {
  day: DayKey;
  count: number;
}

/** Care actions per day for the `days` days ending today (oldest first). `stamps` are local timestamps or day keys. */
export function activityByDay(stamps: string[], today: DayKey, days = 7): DayCount[] {
  const out = Array.from({ length: days }, (_, i) => ({ day: addDays(today, i - days + 1), count: 0 }));
  const index = new Map(out.map((d, i) => [d.day, i]));
  for (const s of stamps) {
    const i = index.get(s.slice(0, 10));
    if (i !== undefined) out[i].count++;
  }
  return out;
}

/** Plants due for water on each of the next `days` days, starting today. Overdue plants count on today. */
export function waterForecast(plants: Plant[], today: DayKey, days = 7): { days: DayCount[]; overdue: number } {
  const out = Array.from({ length: days }, (_, i) => ({ day: addDays(today, i), count: 0 }));
  let overdue = 0;
  for (const p of plants) {
    if (p.archived) continue;
    const d = daysBetween(today, p.nextWaterDate);
    if (d < 0) overdue++;
    const i = Math.max(0, d);
    if (i < days) out[i].count++;
  }
  return { days: out, overdue };
}

export function healthCounts(plants: Plant[]): Record<PlantStatus, number> {
  const counts = { healthy: 0, watch: 0, attention: 0 };
  for (const p of plants) if (!p.archived) counts[p.status]++;
  return counts;
}
