import type { Symptom } from '@/services/ai';
import type { CareTask, CheckIn, DayKey, Plant } from '@/db/types';
import { allSpecies, getCareProfile, type CareProfile } from '@/services/care/careBook';
import { evaluateHealth } from '@/services/care/rulesEngine';
import { daysBetween, formatDay, relativeDayLabel } from '@/services/scheduling/dates';

/**
 * Plant-care assistant that answers from the care book and the user's own plants.
 * Keyword rules, no language model: instant, offline, and it never invents facts.
 */

export type AssistantAction =
  | { type: 'openToday' }
  | { type: 'openSettings' }
  | { type: 'addPlant' }
  | { type: 'checkIn'; plantId: number }
  | { type: 'openPlant'; plantId: number };

export interface AssistantReply {
  text: string;
  action?: { label: string; action: AssistantAction };
}

export interface AssistantContext {
  plants: Plant[];
  /** Today's tasks (open and done). */
  tasks: CareTask[];
  /** Latest check-in per plant. */
  latestCheckIn: Map<number, CheckIn>;
  /** Day of the last "Watered" log entry per plant. */
  lastWatered: Map<number, DayKey>;
  /** Plant chosen with the context chips, if any. */
  focusPlantId: number | null;
  today: DayKey;
}

export const VET_LINE = 'If your pet ate some, call your vet.';

const has = (text: string, words: string[]) => words.some((w) => new RegExp(`\\b${w}`).test(text));
// Whole words only, so "petals" or "category" don't count.
export const PET_WORDS = /\b(cats?|dogs?|pets?|toxic|poisonous|poison|pupp\w*|kittens?|safe for|ate|eats?|chew\w*)\b/;

// Words that point at a symptom, checked in order.
const SYMPTOM_WORDS: [Symptom, string[]][] = [
  ['pests', ['bug', 'pest', 'insect', 'mite', 'aphid', 'web', 'gnat', 'fly', 'flies', 'mealy', 'scale']],
  ['leaf_spots', ['spot', 'mildew', 'powder', 'fungus', 'mold', 'mould']],
  ['root_rot', ['root rot', 'rotten root', 'mushy root', 'roots? (are|look) (brown|black|mushy)']],
  ['yellow_leaves', ['yellow']],
  ['brown_tips', ['brown tip', 'brown edge', 'crisp', 'tips? (are|is|turning) brown', 'brown']],
  ['limp_leaves', ['droop', 'wilt', 'limp', 'sad', 'floppy']],
  ['soft_leaves', ['soft', 'mushy']],
  ['low_light', ['leggy', 'stretch', 'pale']],
  ['overwatering', ['soggy', 'overwater', 'too much water', 'waterlogged']],
  ['dry_soil', ['dry soil', 'soil is dry', 'underwater', 'forgot to water']],
];

/** Names that find a species in a message: common name, key, genus, and a distinctive last word ("orchid", "fern"). */
const SPECIES_ALIASES: [string, CareProfile][] = allSpecies.flatMap((s) => {
  const common = s.commonName.toLowerCase();
  const last = common.split(' ').pop()!;
  const aliases = new Set([common, s.key.replace(/-/g, ' '), (s.scientificName ?? '').split(' ')[0].toLowerCase()]);
  if (last.length > 3 && last !== 'plant') aliases.add(last);
  return [...aliases].filter((a) => a.length > 2).map((a) => [a, s] as [string, CareProfile]);
});

export function mentionedPlants(text: string, plants: Plant[]): Plant[] {
  return plants.filter((p) => {
    if (text.includes(p.nickname.toLowerCase())) return true;
    const sp = getCareProfile(p.speciesKey);
    return SPECIES_ALIASES.some(([alias, s]) => s.key === sp.key && new RegExp(`\\b${alias}`).test(text));
  });
}

export function mentionedSpecies(text: string): CareProfile | null {
  // Longest alias first so "christmas cactus" beats "cactus".
  const hit = [...SPECIES_ALIASES].sort((a, b) => b[0].length - a[0].length).find(([alias]) => new RegExp(`\\b${alias}`).test(text));
  return hit?.[1] ?? null;
}

const nameOf = (p: Plant) => {
  const sp = getCareProfile(p.speciesKey).commonName;
  return p.nickname === sp ? p.nickname : `${p.nickname} (${sp})`;
};
const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** Lower-case, punctuation-free, space-padded text the keyword rules work on. */
export const normalize = (message: string) => ` ${message.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ')} `;

export function reply(message: string, ctx: AssistantContext): AssistantReply {
  const text = normalize(message);
  const focus = ctx.plants.find((p) => p.id === ctx.focusPlantId) ?? null;
  const mentioned = mentionedPlants(text, ctx.plants);
  // Who the question is about: plants named in the message, else the chosen chip.
  const targets = mentioned.length ? mentioned : focus ? [focus] : [];
  const species = targets.length ? null : mentionedSpecies(text);
  const one = targets.length === 1 ? targets[0] : null;

  if (ctx.plants.length === 0 && !species && !has(text, ['add', 'new plant', 'start'])) {
    return {
      text: 'You have no plants yet. Add one with a photo and I can help with its watering, light and problems.',
      action: { label: 'Add a plant', action: { type: 'addPlant' } },
    };
  }

  // Pets first: safety questions must never fall through to another answer.
  if (PET_WORDS.test(text)) {
    return petAnswer(targets, species, ctx.plants);
  }

  const symptom = SYMPTOM_WORDS.find(([, words]) => has(text, words))?.[0];
  if (symptom && !has(text, ['how often', 'when should i water'])) return symptomAnswer(symptom, one, species, ctx);

  if (has(text, ['water', 'thirsty', 'how often', 'dry'])) return waterAnswer(targets, species, ctx);
  if (has(text, ['light', 'sun', 'window', 'dark', 'shade', 'bright', 'lamp'])) return lightAnswer(targets, species, ctx.plants);
  if (has(text, ['repot', 'pot', 'drainage', 'soil mix'])) return repotAnswer(one, species);
  if (has(text, ['fertili', 'feed', 'food', 'nutrient'])) return feedAnswer(one, species);
  if (has(text, ['today', 'to do', 'todo', 'task', 'what should i do', 'chores'])) return todayAnswer(ctx);
  if (has(text, ['how is', "how's", 'doing', 'health', 'status', 'okay', 'ok'])) return statusAnswer(one, ctx);
  if (has(text, ['remind', 'notification', 'vacation', 'holiday', 'away', 'setting', 'backup'])) {
    return {
      text: 'Reminders, care days and vacation mode are in Settings. Vacation mode keeps tasks waiting instead of piling up while you are away.',
      action: { label: 'Open Settings', action: { type: 'openSettings' } },
    };
  }
  if (has(text, ['add', 'new plant', 'identify', 'what plant', 'which plant', 'what is this'])) {
    return {
      text: 'Take a photo and I will suggest which plant it is, then set up its care plan.',
      action: { label: 'Add a plant', action: { type: 'addPlant' } },
    };
  }
  if (species || one) return careSummary(one, species, ctx);
  if (has(text, ['hi', 'hello', 'hey', 'good morning', 'good evening'])) {
    return { text: 'Hi! Ask me about watering, light, pets, or a problem like yellow leaves. Pick a plant above to talk about just that one.' };
  }
  if (has(text, ['thank', 'thanks', 'great', 'cool'])) return { text: 'Happy to help. Your plants are lucky.' };

  return {
    text:
      'I can help with watering, light, pets, repotting, feeding and problems like yellow leaves, brown tips or bugs. ' +
      'Try "What needs water today?" or "Why is Ollie drooping?"',
  };
}

function petAnswer(targets: Plant[], species: CareProfile | null, plants: Plant[]): AssistantReply {
  const lines: string[] = [];
  let risky = false;
  const describe = (sp: CareProfile, label: string) => {
    if (sp.petSafety !== 'safe') risky = true;
    lines.push(`${label}: ${sp.petText}`);
  };
  if (targets.length) targets.forEach((p) => describe(getCareProfile(p.speciesKey), nameOf(p)));
  else if (species) describe(species, species.commonName);
  else {
    const unsafe = plants.filter((p) => getCareProfile(p.speciesKey).petSafety !== 'safe');
    if (!unsafe.length) return { text: 'Good news: none of your plants are known to be toxic to cats or dogs.' };
    unsafe.forEach((p) => describe(getCareProfile(p.speciesKey), nameOf(p)));
    lines.unshift('These of your plants are not safe for pets:');
    const safe = plants.length - unsafe.length;
    if (safe) lines.push(`Your other ${safe === 1 ? 'plant is' : `${safe} plants are`} safe.`);
  }
  if (risky) lines.push(/out of reach|away from pets/i.test(lines.join(' ')) ? VET_LINE : `Keep it out of reach. ${VET_LINE}`);
  return { text: lines.join('\n') };
}

function symptomAnswer(symptom: Symptom, plant: Plant | null, species: CareProfile | null, ctx: AssistantContext): AssistantReply {
  const profile = plant ? getCareProfile(plant.speciesKey) : (species ?? getCareProfile('unknown', 'tropical'));
  const watered = plant ? ctx.lastWatered.get(plant.id) : undefined;
  const r = evaluateHealth({
    tags: [{ tag: symptom, confidence: 0.9 }],
    profile,
    previousStatus: plant?.status ?? 'healthy',
    lastWateredDaysAgo: watered ? daysBetween(watered, ctx.today) : null,
    planCompleted: false,
  });
  const steps = r.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const who = plant ? `${plant.nickname}: ` : '';
  return {
    text: `${who}${r.title}. ${r.body}\n\nWhat to do:\n${steps}${plant ? '' : '\n\nPick the plant above for advice that fits it.'}`,
    action: plant ? { label: `Check ${plant.nickname}`, action: { type: 'checkIn', plantId: plant.id } } : undefined,
  };
}

function waterAnswer(targets: Plant[], species: CareProfile | null, ctx: AssistantContext): AssistantReply {
  if (targets.length) {
    const lines = targets.map((p) => {
      const sp = getCareProfile(p.speciesKey);
      const due = daysBetween(ctx.today, p.nextWaterDate);
      const when = due <= 0 ? 'Water it today.' : `Next watering: ${relativeDayLabel(p.nextWaterDate, ctx.today).toLowerCase()} (${formatDay(p.nextWaterDate)}).`;
      const last = ctx.lastWatered.get(p.id);
      const lastText = last ? ` Last watered ${relativeDayLabel(last, ctx.today).toLowerCase()}.` : '';
      return `${p.nickname}: ${when}${lastText} ${sp.waterText}`;
    });
    return { text: lines.join('\n\n') };
  }
  if (species) return { text: `${species.commonName}: ${species.waterText}` };
  const due = ctx.plants.filter((p) => daysBetween(p.nextWaterDate, ctx.today) >= 0);
  if (due.length) {
    return {
      text: `${due.length === 1 ? 'This one needs' : 'These need'} water today: ${list(due.map((p) => p.nickname))}. Tick them off on Today when done.`,
      action: { label: 'Open Today', action: { type: 'openToday' } },
    };
  }
  const next = [...ctx.plants].sort((a, b) => a.nextWaterDate.localeCompare(b.nextWaterDate))[0];
  return {
    text: `Nothing needs water today.${next ? ` Next up: ${next.nickname}, ${relativeDayLabel(next.nextWaterDate, ctx.today).toLowerCase()}.` : ''}`,
  };
}

function lightAnswer(targets: Plant[], species: CareProfile | null, plants: Plant[]): AssistantReply {
  const subjects: [string, CareProfile][] = targets.length
    ? targets.map((p) => [p.nickname, getCareProfile(p.speciesKey)])
    : species
      ? [[species.commonName, species]]
      : plants.slice(0, 4).map((p) => [p.nickname, getCareProfile(p.speciesKey)]);
  return { text: subjects.map(([name, sp]) => `${name}: ${sp.lightText}`).join('\n') };
}

function repotAnswer(plant: Plant | null, species: CareProfile | null): AssistantReply {
  const sp = plant ? getCareProfile(plant.speciesKey) : species;
  const mix =
    sp?.category === 'orchid'
      ? 'Use orchid bark, never normal soil.'
      : sp?.category === 'succulent'
        ? 'Use cactus and succulent mix, and a pot only slightly bigger.'
        : 'Use fresh indoor potting mix, and a pot 2–3 cm wider than the old one.';
  return {
    text:
      `${plant ? `${plant.nickname}: ` : ''}Repot in spring when roots poke out of the bottom or circle the pot, usually every 1–2 years. ` +
      `${mix} Always use a pot with a drainage hole, and water lightly for the first week after.`,
  };
}

function feedAnswer(plant: Plant | null, species: CareProfile | null): AssistantReply {
  const sp = plant ? getCareProfile(plant.speciesKey) : species;
  const how =
    sp?.category === 'orchid'
      ? 'Use orchid fertilizer at half strength every 2–4 weeks while it grows.'
      : sp?.category === 'succulent'
        ? 'Feed only 2–3 times in spring and summer with cactus fertilizer at half strength.'
        : 'Feed once a month in spring and summer with houseplant fertilizer at half strength.';
  return { text: `${plant ? `${plant.nickname}: ` : ''}${how} Skip feeding in winter and right after repotting, and always water first.` };
}

function todayAnswer(ctx: AssistantContext): AssistantReply {
  const open = ctx.tasks.filter((t) => t.doneAt === null);
  if (!open.length) return { text: 'All done for today. Nothing else to do.' };
  const names = new Map(ctx.plants.map((p) => [p.id, p.nickname]));
  const lines = open.slice(0, 5).map((t) => `• ${t.title}${t.kind === 'water' ? '' : ` (${names.get(t.plantId)})`}`);
  if (open.length > 5) lines.push(`…and ${open.length - 5} more.`);
  return {
    text: `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left today:\n${lines.join('\n')}`,
    action: { label: 'Open Today', action: { type: 'openToday' } },
  };
}

function statusAnswer(plant: Plant | null, ctx: AssistantContext): AssistantReply {
  if (!plant) {
    const struggling = ctx.plants.filter((p) => p.status !== 'healthy');
    return {
      text: struggling.length
        ? `${ctx.plants.length - struggling.length} of your ${ctx.plants.length} plants are healthy. Keep an eye on ${list(struggling.map((p) => p.nickname))}.`
        : `All ${ctx.plants.length} of your plants are healthy.`,
    };
  }
  const ci = ctx.latestCheckIn.get(plant.id);
  const status = { healthy: 'looks healthy', watch: 'needs a closer eye', attention: 'needs attention' }[plant.status];
  const last = ci ? ` Last check-in ${relativeDayLabel(ci.date.slice(0, 10), ctx.today).toLowerCase()}: ${ci.title}.` : ' No photo check-in yet.';
  return {
    text: `${plant.nickname} ${status}.${last}`,
    action: { label: `Check ${plant.nickname}`, action: { type: 'checkIn', plantId: plant.id } },
  };
}

function careSummary(plant: Plant | null, species: CareProfile | null, ctx: AssistantContext): AssistantReply {
  const sp = plant ? getCareProfile(plant.speciesKey) : species!;
  const lines = [`${plant ? plant.nickname : sp.commonName} in short:`, `Water: ${sp.waterText}`, `Light: ${sp.lightText}`, `Pets: ${sp.petText}`];
  if (sp.notes) lines.push(`Tip: ${sp.notes}`);
  if (sp.petSafety === 'toxic') lines.push(VET_LINE);
  return {
    text: lines.join('\n'),
    action: plant ? { label: `Open ${plant.nickname}`, action: { type: 'openPlant', plantId: plant.id } } : undefined,
  };
}

/** Suggested questions, using the user's own plant names. */
export function suggestions(plants: Plant[], focus: Plant | null): string[] {
  const p = focus ?? plants[0];
  if (!p) return ['How do I add a plant?', 'Which plants are safe for cats?'];
  return [
    'What needs water today?',
    `Is ${p.nickname} safe for my cat?`,
    `Why is ${p.nickname} getting yellow leaves?`,
    `How much light does ${p.nickname} need?`,
  ];
}
