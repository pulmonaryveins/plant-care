import type { Symptom, SymptomTag } from '@/services/ai';

/** Things a photo can't show reliably, asked as one-tap questions during a check-in. */
export interface Question {
  key: string;
  /** Label for the saved summary. */
  short: string;
  question: string;
  options: { label: string; tag?: Symptom }[];
  /** Only ask when the user took the roots/soil photo. */
  needsRootPhoto?: boolean;
}

export const CHECK_IN_QUESTIONS: Question[] = [
  { key: 'yellow', short: 'Yellow leaves', question: 'Any yellow leaves?', options: [{ label: 'Yes', tag: 'yellow_leaves' }, { label: 'No' }] },
  { key: 'droop', short: 'Drooping', question: 'Is it drooping or wilting?', options: [{ label: 'Yes', tag: 'limp_leaves' }, { label: 'No' }] },
  { key: 'tips', short: 'Brown tips', question: 'Brown, crispy tips or edges?', options: [{ label: 'Yes', tag: 'brown_tips' }, { label: 'No' }] },
  {
    key: 'soil',
    short: 'Soil',
    question: 'Push a finger 2 cm into the soil. How does it feel?',
    options: [{ label: 'Dry', tag: 'dry_soil' }, { label: 'Damp' }, { label: 'Soggy', tag: 'overwatering' }],
  },
  {
    key: 'roots',
    short: 'Roots',
    question: 'In your roots photo, the roots look…',
    needsRootPhoto: true,
    options: [{ label: 'Firm, white or green' }, { label: 'Brown and mushy', tag: 'root_rot' }, { label: 'Can’t tell' }],
  },
];

/** What the user told us counts as fairly sure: they looked at the real plant. */
const ANSWER_CONFIDENCE = 0.85;

export function tagsFromAnswers(answers: Record<string, string>): SymptomTag[] {
  return CHECK_IN_QUESTIONS.flatMap((q) => {
    const tag = q.options.find((o) => o.label === answers[q.key])?.tag;
    return tag ? [{ tag, confidence: ANSWER_CONFIDENCE }] : [];
  });
}

/** Short text for the check-in record, e.g. "Yellow leaves: No · Soil: Soggy". */
export function summarizeAnswers(answers: Record<string, string>): string | null {
  const parts = CHECK_IN_QUESTIONS.filter((q) => answers[q.key]).map((q) => `${q.short}: ${answers[q.key]}`);
  return parts.length ? parts.join(' · ') : null;
}
