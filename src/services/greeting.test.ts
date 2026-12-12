import { greeting } from './greeting';

const at = (h: number, m = 0) => new Date(2026, 11, 12, h, m);

test('greeting follows the clock', () => {
  expect(greeting(at(6))).toBe('Good morning');
  expect(greeting(at(13))).toBe('Good afternoon');
  expect(greeting(at(19))).toBe('Good evening');
  expect(greeting(at(23))).toBe('Good night');
  expect(greeting(at(3))).toBe('Good night');
});
