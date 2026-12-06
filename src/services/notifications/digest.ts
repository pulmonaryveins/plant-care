import type { DayKey, Plant, Settings } from '@/db/types';
import { plantsDueForCheckIn } from '@/services/care/overview';
import { addDays, daysBetween, fromDayKey, toDayKey } from '@/services/scheduling/dates';

const DAYS_AHEAD = 7;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface Digest {
  at: Date;
  body: string;
}

/**
 * One digest per day for the next week, only on days with something to do, never during vacation.
 * Assumes nothing gets done in the meantime: we reschedule after every change, so later days self-correct.
 */
export function planDigests(
  plants: Plant[],
  openPlanSteps: number,
  latest: Map<number, DayKey>,
  settings: Settings,
  now: Date,
): Digest[] {
  const today = toDayKey(now);
  const [h, m] = settings.digestTime.split(':').map(Number);
  const out: Digest[] = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = addDays(today, i);
    if (settings.vacationUntil && daysBetween(day, settings.vacationUntil) >= 0) continue;
    const at = fromDayKey(day);
    at.setHours(h, m, 0, 0);
    if (at <= now) continue;

    const water = plants.filter((p) => daysBetween(p.nextWaterDate, day) >= 0).length;
    const checkIns = plantsDueForCheckIn(plants, latest, settings.checkInCadence, day).length;
    const parts = [
      water && plural(water, 'plant needs water', 'plants need water'),
      openPlanSteps && plural(openPlanSteps, 'care step', 'care steps'),
      checkIns && plural(checkIns, 'photo check-in', 'photo check-ins'),
    ].filter(Boolean);
    if (parts.length) out.push({ at, body: `${parts.join(', ')} today` });
  }
  return out;
}
