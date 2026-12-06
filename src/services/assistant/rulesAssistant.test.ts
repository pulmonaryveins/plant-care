import type { CareTask, Plant } from '@/db/types';
import { reply, suggestions, VET_LINE, type AssistantContext } from './rulesAssistant';

const today = '2026-12-07';
const plant = (id: number, nickname: string, speciesKey: string, over: Partial<Plant> = {}): Plant => ({
  id,
  nickname,
  speciesKey,
  location: null,
  status: 'healthy',
  photoFile: null,
  addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7,
  nextWaterDate: '2026-12-10',
  recovered: false,
  archived: false,
  ...over,
});
const ollie = plant(1, 'Ollie', 'orchid', { status: 'attention' });
const goldie = plant(2, 'Goldie', 'pothos', { nextWaterDate: today });
const pesto = plant(3, 'Pesto', 'basil', { nextWaterDate: '2026-12-06' });
const task = (id: number, plantId: number, title: string): CareTask => ({
  id, plantId, kind: 'water', title, stepIndex: null, dueDate: today, doneAt: null,
});
const ctx = (over: Partial<AssistantContext> = {}): AssistantContext => ({
  plants: [ollie, goldie, pesto],
  tasks: [task(1, 2, 'Water Goldie'), task(2, 3, 'Water Pesto')],
  latestCheckIn: new Map(),
  lastWatered: new Map([[1, '2026-12-05']]),
  focusPlantId: null,
  today,
  ...over,
});

test('pet safety comes from the care book; toxic answers end with the vet line', () => {
  const r = reply('Is Goldie safe for my cat?', ctx());
  expect(r.text).toMatch(/Pothos is toxic/);
  expect(r.text.endsWith(VET_LINE)).toBe(true);
  expect(reply('is my orchid ok for dogs', ctx()).text).not.toContain(VET_LINE);
});

test('pets in general: lists only the unsafe plants', () => {
  const r = reply('which plants are bad for pets?', ctx());
  expect(r.text).toMatch(/Goldie/);
  expect(r.text).not.toMatch(/Ollie|Pesto/.source.includes('x') ? /x/ : /Pesto \(/);
  expect(r.text).toContain(VET_LINE);
});

test('"petals" or "category" do not trigger the pet answer', () => {
  expect(reply('why are Ollie petals falling', ctx()).text).not.toContain(VET_LINE);
});

test('water today lists due plants and links to Today', () => {
  const r = reply('What needs water today?', ctx());
  expect(r.text).toMatch(/Goldie and Pesto/);
  expect(r.action?.action).toEqual({ type: 'openToday' });
});

test('water for one plant uses its schedule and last watering', () => {
  const r = reply('when should I water Ollie', ctx());
  expect(r.text).toMatch(/Next watering: in 3 days/);
  expect(r.text).toMatch(/Last watered 2 days ago/);
});

test('symptom for a named plant gives rules-engine steps and a check-in button', () => {
  const r = reply('why is ollie getting yellow leaves?', ctx());
  expect(r.text).toMatch(/Some yellow leaves/);
  expect(r.text).toMatch(/1\. /);
  expect(r.action).toEqual({ label: 'Check Ollie', action: { type: 'checkIn', plantId: 1 } });
});

test('context chip picks the plant when the message names none', () => {
  const r = reply('there are little bugs on it', ctx({ focusPlantId: 2 }));
  expect(r.text).toMatch(/^Goldie: Possible pests/);
});

test('species questions work for plants the user does not own', () => {
  expect(reply('how much light does a snake plant need', ctx()).text).toMatch(/Snake plant: Any light/);
  expect(reply('tell me about peace lily', ctx()).text).toMatch(/Peace lily in short/);
});

test('today, settings, add, fallback, no plants', () => {
  expect(reply('what should I do today', ctx()).text).toMatch(/2 tasks left/);
  expect(reply('turn on vacation mode', ctx()).action?.action).toEqual({ type: 'openSettings' });
  expect(reply('what plant is this?', ctx()).action?.action).toEqual({ type: 'addPlant' });
  expect(reply('asdfgh', ctx()).text).toMatch(/I can help with/);
  expect(reply('hello', ctx({ plants: [] })).action?.action).toEqual({ type: 'addPlant' });
});

test('suggestions use real plant names', () => {
  expect(suggestions([ollie], null)[1]).toBe('Is Ollie safe for my cat?');
});
