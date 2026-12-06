import type { Plant } from '@/db/types';
import type { AssistantContext } from './rulesAssistant';
import { buildFacts, isPetQuestion } from './smartChat';

const today = '2026-12-07';
const plant = (id: number, nickname: string, speciesKey: string, over: Partial<Plant> = {}): Plant => ({
  id, nickname, speciesKey, location: null, status: 'healthy', photoFile: null, addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7, nextWaterDate: '2026-12-10', recovered: false, archived: false, ...over,
});
const ctx = (over: Partial<AssistantContext> = {}): AssistantContext => ({
  plants: [plant(1, 'Ollie', 'orchid', { status: 'attention', location: 'Kitchen' }), plant(2, 'Sid', 'snake-plant')],
  tasks: [],
  latestCheckIn: new Map(),
  lastWatered: new Map([[1, '2026-12-05']]),
  focusPlantId: null,
  today,
  ...over,
});

test('pet questions are kept away from the AI', () => {
  expect(isPetQuestion('Is Sid safe for my cat?')).toBe(true);
  expect(isPetQuestion('my dog chewed a leaf')).toBe(true);
  expect(isPetQuestion('why are the petals falling off')).toBe(false);
});

test('facts include the user plants, their schedule and the care guide for the plant asked about', () => {
  const f = buildFacts('why is ollie drooping', ctx());
  expect(f).toContain('Today: ');
  expect(f).toMatch(/- Ollie: Moth orchid\. Status: needs attention\. Location: Kitchen\. Next watering check: in 3 days\. Last watered: 2 days ago\./);
  expect(f).toContain('The question is about: Ollie.');
  expect(f).toContain('Care guide for Moth orchid (Phalaenopsis):');
  expect(f).not.toContain('Care guide for Snake plant');
});

test('general questions get the care guide of every owned species; unowned species too', () => {
  const f = buildFacts('how do I keep my plants alive in winter', ctx());
  expect(f).toContain('Care guide for Moth orchid');
  expect(f).toContain('Care guide for Snake plant');
  expect(buildFacts('tips for a peace lily', ctx())).toContain('Care guide for Peace lily');
});

test('no plants is stated, not invented', () => {
  expect(buildFacts('hello', ctx({ plants: [] }))).toContain('The user has no plants in the app yet.');
});
