import type { PlantStatus } from '@/db/types';
import type { Symptom, SymptomTag } from '@/services/ai';
import type { CareProfile } from './careBook';

export const LOW_CONFIDENCE = 0.6;

export interface FollowUp {
  question: string;
  options: { label: string; delta: number }[];
}

export interface HealthResult {
  status: PlantStatus;
  title: string;
  body: string;
  confidence: number;
  symptomTags: Symptom[];
  steps: string[];
  recovered: boolean;
  /** Only when confidence is below LOW_CONFIDENCE: ask instead of guessing. */
  followUp: FollowUp | null;
}

export interface HealthInput {
  tags: SymptomTag[];
  profile: CareProfile;
  previousStatus: PlantStatus;
  /** Days since the last "Watered" log entry, null if never. */
  lastWateredDaysAgo: number | null;
  /** The plant had a plan from an earlier check-in and every step is done. */
  planCompleted: boolean;
}

interface Rule {
  status: PlantStatus;
  title: string;
  body: (p: CareProfile, input: HealthInput) => string;
  steps: (p: CareProfile) => string[];
  followUp: FollowUp;
}

const NEW_SINCE_LAST: FollowUp = {
  question: 'Is this new since your last check-in?',
  options: [
    { label: 'Yes, it is new', delta: 0.15 },
    { label: 'No, it was there before', delta: -0.1 },
    { label: 'Not sure', delta: 0 },
  ],
};

const RULES: Record<Symptom, Rule> = {
  root_rot: {
    status: 'attention',
    title: 'Roots look soggy',
    body: () => 'Some roots look brown and soft, a sign of root rot from too much water. Caught early, most plants recover after repotting.',
    steps: () => [
      'Take the plant out of its pot',
      'Cut off brown, mushy roots with clean scissors',
      'Repot in fresh, dry potting mix',
      'Wait a week before watering again',
    ],
    followUp: {
      question: 'Do the roots feel mushy when you squeeze them?',
      options: [
        { label: 'Yes, mushy', delta: 0.2 },
        { label: 'No, firm', delta: -0.3 },
        { label: 'Not sure', delta: 0 },
      ],
    },
  },
  pests: {
    status: 'attention',
    title: 'Possible pests',
    body: () => 'There are small spots or webbing that look like pests. Acting now stops them spreading to other plants.',
    steps: () => ['Move it away from your other plants', 'Wipe every leaf with a damp cloth', 'Check again in 3 days'],
    followUp: NEW_SINCE_LAST,
  },
  leaf_spots: {
    status: 'watch',
    title: 'Spots on the leaves',
    body: () =>
      'Brown or black spots, or a white powdery coating, usually come from a fungus. It spreads when leaves stay wet and the air is still.',
    steps: () => [
      'Cut off the worst-affected leaves with clean scissors',
      'Water the soil, not the leaves',
      'Give it more air: space it from other plants',
      'Check again in 3 days',
    ],
    followUp: NEW_SINCE_LAST,
  },
  yellow_leaves: {
    status: 'watch',
    title: 'Some yellow leaves',
    body: (p, i) =>
      i.lastWateredDaysAgo !== null && i.lastWateredDaysAgo < p.waterIntervalDays / 2
        ? `Yellow leaves usually mean the soil stays wet too long. You watered ${i.lastWateredDaysAgo === 0 ? 'today' : `${i.lastWateredDaysAgo} days ago`}, so let it dry out more first.`
        : 'Yellow leaves have two common causes: soil that stays wet too long (most common) or soil left bone dry. Your finger tells which. A few old lower leaves turning yellow is also normal.',
    steps: (p) => [
      'Push a finger 2 cm into the soil',
      'Wet or soggy: do not water. Let it dry out and check it has a drainage hole',
      `Bone dry: water slowly until it drains out of the bottom. ${p.waterText}`,
      'Remove leaves that are fully yellow',
    ],
    followUp: {
      question: 'Does the soil feel wet right now?',
      options: [
        { label: 'Yes, wet', delta: 0.2 },
        { label: 'No, dry', delta: -0.1 },
        { label: 'Not sure', delta: 0 },
      ],
    },
  },
  overwatering: {
    status: 'watch',
    title: 'Too much water',
    body: () => 'The plant shows signs of getting more water than it needs.',
    steps: (p) => [`Let the soil dry before the next watering: ${p.waterText}`],
    followUp: NEW_SINCE_LAST,
  },
  soft_leaves: {
    status: 'watch',
    title: 'Leaves a little soft',
    body: (p) =>
      p.category === 'succulent'
        ? 'Soft leaves on a succulent usually mean too much water.'
        : 'Soft, limp leaves can mean the roots are struggling, from too much or too little water.',
    steps: (p) => ['Skip watering until the soil is fully dry', `Check the light: ${p.lightText}`],
    followUp: NEW_SINCE_LAST,
  },
  limp_leaves: {
    status: 'watch',
    title: 'Leaves drooping',
    body: () => 'Drooping leaves usually mean the plant is thirsty, or the roots are too wet to work.',
    steps: () => ['Feel the soil: water if dry, wait if wet', 'Check again in 2 days'],
    followUp: NEW_SINCE_LAST,
  },
  dry_soil: {
    status: 'watch',
    title: 'Soil looks very dry',
    body: (p) => `The soil looks dry and pulled away from the pot. ${p.waterText}`,
    steps: () => ['Water slowly until it runs out of the bottom', 'Tip out any water left in the saucer'],
    followUp: {
      question: 'When did you last water it?',
      options: [
        { label: 'Over a week ago', delta: 0.2 },
        { label: 'In the last few days', delta: -0.15 },
        { label: 'Not sure', delta: 0 },
      ],
    },
  },
  brown_tips: {
    status: 'watch',
    title: 'Brown leaf tips',
    body: () => 'Brown, crispy tips usually come from dry air or uneven watering. Not dangerous, but worth fixing.',
    steps: () => ['Water evenly; do not let it dry out completely', 'Move it away from heaters or air vents'],
    followUp: NEW_SINCE_LAST,
  },
  low_light: {
    status: 'watch',
    title: 'Needs more light',
    body: (p) => `The plant is stretching or pale, a sign of too little light. ${p.lightText}`,
    steps: (p) => [`Move it to a brighter spot: ${p.lightText}`],
    followUp: NEW_SINCE_LAST,
  },
};

const SEVERITY: Record<PlantStatus, number> = { healthy: 0, watch: 1, attention: 2 };

export function evaluateHealth(input: HealthInput): HealthResult {
  const tags = [...input.tags].sort(
    (a, b) => SEVERITY[RULES[b.tag].status] - SEVERITY[RULES[a.tag].status] || b.confidence - a.confidence,
  );
  const main = tags[0];

  if (!main) {
    const wasStruggling = input.previousStatus !== 'healthy';
    const recovered = wasStruggling && input.planCompleted;
    return {
      status: 'healthy',
      title: recovered ? 'Recovering well' : wasStruggling ? 'Looking better' : 'Looking good',
      body: recovered
        ? 'You finished the care plan and the plant looks healthy again. Back to the normal routine.'
        : wasStruggling
          ? 'No problems found this time. Keep following the care plan.'
          : 'No problems found. Keep doing what you are doing.',
      confidence: 0.9,
      symptomTags: [],
      steps: [],
      recovered,
      followUp: null,
    };
  }

  const rule = RULES[main.tag];
  return {
    status: rule.status,
    title: rule.title,
    body: rule.body(input.profile, input),
    confidence: main.confidence,
    symptomTags: tags.map((t) => t.tag),
    steps: rule.steps(input.profile),
    recovered: false,
    followUp: main.confidence < LOW_CONFIDENCE ? rule.followUp : null,
  };
}

/** Applies a follow-up answer; never goes outside 5–99%. */
export function adjustConfidence(confidence: number, delta: number): number {
  return Math.min(0.99, Math.max(0.05, Math.round((confidence + delta) * 100) / 100));
}
