import { mockHealthAnalyzer, mockIdentifier } from '@/services/ai';
import { getCareProfile } from './careBook';
import { buildCarePlan } from './plants';
import { adjustConfidence, evaluateHealth, type HealthInput } from './rulesEngine';

const base: HealthInput = {
  tags: [],
  profile: getCareProfile('pothos'),
  previousStatus: 'healthy',
  lastWateredDaysAgo: null,
  planCompleted: false,
};

describe('evaluateHealth', () => {
  test('no symptoms on a healthy plant', () => {
    expect(evaluateHealth(base)).toMatchObject({ status: 'healthy', title: 'Looking good', steps: [], followUp: null });
  });

  test('finished plan + clean check-in = Recovering well', () => {
    const r = evaluateHealth({ ...base, previousStatus: 'attention', planCompleted: true });
    expect(r).toMatchObject({ status: 'healthy', title: 'Recovering well', recovered: true });
    expect(evaluateHealth({ ...base, previousStatus: 'watch' }).title).toBe('Looking better');
  });

  test('most severe symptom wins and drives the steps', () => {
    const r = evaluateHealth({
      ...base,
      tags: [
        { tag: 'yellow_leaves', confidence: 0.9 },
        { tag: 'root_rot', confidence: 0.7 },
      ],
    });
    expect(r.status).toBe('attention');
    expect(r.title).toBe('Roots look soggy');
    expect(r.confidence).toBe(0.7);
    expect(r.symptomTags).toEqual(['root_rot', 'yellow_leaves']);
    expect(r.steps.length).toBeGreaterThan(0);
  });

  test('uses the care log: recent watering is mentioned for yellow leaves', () => {
    const r = evaluateHealth({ ...base, tags: [{ tag: 'yellow_leaves', confidence: 0.8 }], lastWateredDaysAgo: 2 });
    expect(r.body).toMatch(/watered 2 days ago/);
  });

  test('low confidence asks a follow-up instead of guessing', () => {
    expect(evaluateHealth({ ...base, tags: [{ tag: 'brown_tips', confidence: 0.52 }] }).followUp).not.toBeNull();
    expect(evaluateHealth({ ...base, tags: [{ tag: 'brown_tips', confidence: 0.8 }] }).followUp).toBeNull();
  });

  test('adjustConfidence clamps', () => {
    expect(adjustConfidence(0.52, 0.15)).toBe(0.67);
    expect(adjustConfidence(0.95, 0.2)).toBe(0.99);
    expect(adjustConfidence(0.1, -0.3)).toBe(0.05);
  });
});

describe('buildCarePlan', () => {
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  test('normal light, drainage ok: no steps, first water halfway', () => {
    expect(buildCarePlan(getCareProfile('monstera'), 'medium', 'yes', everyDay, '2026-12-07')).toEqual({
      waterIntervalDays: 7,
      nextWaterDate: '2026-12-11',
      steps: [],
    });
  });

  test('low light stretches the interval and moves sun lovers; no drainage adds repot step', () => {
    const p = buildCarePlan(getCareProfile('aloe-vera'), 'low', 'no', everyDay, '2026-12-07');
    expect(p.waterIntervalDays).toBe(18);
    expect(p.steps).toHaveLength(2);
    expect(p.steps[0]).toMatch(/drainage hole/);
  });
});

describe('mock AI is deterministic', () => {
  test('same photo, same answer; ranked distinct matches', async () => {
    const { matches: a } = await mockIdentifier.identify('file:///x/1.jpg');
    expect((await mockIdentifier.identify('file:///x/1.jpg')).matches).toEqual(a);
    expect(new Set(a.map((m) => m.speciesKey)).size).toBe(3);
    expect(a[0].confidence).toBeGreaterThan(a[1].confidence);
    expect(await mockHealthAnalyzer.analyze('a', 'b')).toEqual(await mockHealthAnalyzer.analyze('a', 'b'));
  });
});
