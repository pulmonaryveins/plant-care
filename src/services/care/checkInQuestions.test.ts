import { evaluateHealth } from './rulesEngine';
import { getCareProfile } from './careBook';
import { summarizeAnswers, tagsFromAnswers } from './checkInQuestions';

test('answers become symptom tags; "No"/"Damp" add nothing', () => {
  expect(tagsFromAnswers({ yellow: 'No', droop: 'No', tips: 'No', soil: 'Damp' })).toEqual([]);
  expect(tagsFromAnswers({ yellow: 'Yes', soil: 'Soggy' }).map((t) => t.tag)).toEqual(['yellow_leaves', 'overwatering']);
  expect(tagsFromAnswers({ roots: 'Brown and mushy' })[0].tag).toBe('root_rot');
});

test('photo finding + answers flow through the rules engine; severity wins', () => {
  const r = evaluateHealth({
    tags: [{ tag: 'leaf_spots', confidence: 0.8 }, ...tagsFromAnswers({ roots: 'Brown and mushy' })],
    profile: getCareProfile('orchid'),
    previousStatus: 'healthy',
    lastWateredDaysAgo: null,
    planCompleted: false,
  });
  expect(r.status).toBe('attention');
  expect(r.title).toBe('Roots look soggy');
  expect(r.symptomTags).toEqual(['root_rot', 'leaf_spots']);
});

test('summary for the record', () => {
  expect(summarizeAnswers({})).toBeNull();
  expect(summarizeAnswers({ yellow: 'No', soil: 'Soggy' })).toBe('Yellow leaves: No · Soil: Soggy');
});
