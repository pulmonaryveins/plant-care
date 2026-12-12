import { dayPhase, greeting } from './timeOfDay';

const at = (h: number, m = 0) => new Date(2026, 11, 12, h, m);

test('phase boundaries', () => {
  expect(dayPhase(at(4, 59))).toBe('night');
  expect(dayPhase(at(5))).toBe('dawn');
  expect(dayPhase(at(7, 59))).toBe('dawn');
  expect(dayPhase(at(8))).toBe('day');
  expect(dayPhase(at(16, 59))).toBe('day');
  expect(dayPhase(at(17))).toBe('dusk');
  expect(dayPhase(at(20))).toBe('night');
  expect(dayPhase(at(0))).toBe('night');
});

test('greeting follows the clock', () => {
  expect(greeting(at(6))).toBe('Good morning');
  expect(greeting(at(13))).toBe('Good afternoon');
  expect(greeting(at(19))).toBe('Good evening');
  expect(greeting(at(23))).toBe('Good night');
  expect(greeting(at(3))).toBe('Good night');
});
