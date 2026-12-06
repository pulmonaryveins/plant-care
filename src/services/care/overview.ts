import type { CareTask, CheckInCadence, DayKey, Plant, Settings } from '@/db/types';
import { daysBetween, nextCheckInDate } from '@/services/scheduling/dates';

export function checkInDueDate(
  plant: Plant,
  latest: Map<number, DayKey>,
  cadence: CheckInCadence,
  today: DayKey,
): DayKey {
  return nextCheckInDate(latest.get(plant.id) ?? null, plant.status, cadence, today);
}

export function plantsDueForCheckIn(
  plants: Plant[],
  latest: Map<number, DayKey>,
  cadence: CheckInCadence,
  today: DayKey,
): Plant[] {
  return plants.filter((p) => daysBetween(checkInDueDate(p, latest, cadence, today), today) >= 0);
}

export function onVacation(settings: Settings, today: DayKey): boolean {
  return settings.vacationUntil !== null && daysBetween(today, settings.vacationUntil) >= 0;
}

export function groupTasks(tasks: CareTask[]) {
  return {
    water: tasks.filter((t) => t.kind === 'water'),
    planSteps: tasks.filter((t) => t.kind === 'plan_step'),
    other: tasks.filter((t) => t.kind === 'feed' || t.kind === 'rotate'),
  };
}

/** Short line for plant cards: "Water today", "Water overdue", "Water in 3 days". */
export function nextTaskLabel(plant: Plant, today: DayKey): string {
  const n = daysBetween(today, plant.nextWaterDate);
  if (n < 0) return 'Water overdue';
  if (n === 0) return 'Water today';
  return n === 1 ? 'Water tomorrow' : `Water in ${n} days`;
}

export const needsAttention = (p: Plant) => p.status !== 'healthy';

/** One cross-plant sentence for the Garden screen. */
export function gardenInsight(plants: Plant[], today: DayKey): string {
  if (plants.length === 0) return 'Add your first plant to get a care plan.';
  const thirsty = plants.filter((p) => daysBetween(p.nextWaterDate, today) >= 0).length;
  const struggling = plants.filter(needsAttention).length;
  if (struggling === 0 && thirsty === 0) return 'Every plant is healthy and watered. Nothing to do today.';
  const parts: string[] = [];
  if (thirsty > 0) parts.push(`${thirsty} ${thirsty === 1 ? 'plant needs' : 'plants need'} water today`);
  if (struggling > 0) parts.push(`${struggling} ${struggling === 1 ? 'is' : 'are'} being watched closely`);
  const sentence = parts.join(', and ');
  return sentence[0].toUpperCase() + sentence.slice(1) + '.';
}
