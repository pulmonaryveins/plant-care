import {
  addDays,
  daysBetween,
  estimateMinutes,
  nextCheckInDate,
  relativeDayLabel,
  snapToCareDay,
  toDayKey,
  weekday,
} from './dates';

// 2026-12-07 is a Monday.
const MON = '2026-12-07';
const [SUN, TUE, WED, THU, FRI, SAT] = [0, 2, 3, 4, 5, 6];

describe('day keys', () => {
  test('toDayKey uses local date with zero padding', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  test('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('addDays survives DST change (late March / early November)', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
  });

  test('daysBetween is signed', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-01')).toBe(-7);
  });

  test('weekday', () => {
    expect(weekday(MON)).toBe(1);
  });
});

describe('nextCheckInDate', () => {
  test('no check-in yet means due today', () => {
    expect(nextCheckInDate(null, 'healthy', 'weekly', MON)).toBe(MON);
  });

  test('healthy follows the cadence setting', () => {
    expect(nextCheckInDate(MON, 'healthy', 'weekly', MON)).toBe('2026-12-14');
    expect(nextCheckInDate(MON, 'healthy', 'every3days', MON)).toBe('2026-12-10');
    expect(nextCheckInDate(MON, 'healthy', 'daily', MON)).toBe('2026-12-08');
  });

  test('watch is 2 days, attention is daily, regardless of setting', () => {
    expect(nextCheckInDate(MON, 'watch', 'weekly', MON)).toBe('2026-12-09');
    expect(nextCheckInDate(MON, 'attention', 'weekly', MON)).toBe('2026-12-08');
  });
});

describe('snapToCareDay', () => {
  const today = '2026-12-01';

  test('keeps the date when it is already a care day or no care days are set', () => {
    expect(snapToCareDay(MON, [1], 'tropical', today)).toBe(MON);
    expect(snapToCareDay(MON, [], 'tropical', today)).toBe(MON);
  });

  test('tropical prefers one day earlier', () => {
    expect(snapToCareDay(MON, [SUN, TUE], 'tropical', today)).toBe('2026-12-06');
  });

  test('succulent prefers later and may slip up to 3 days', () => {
    expect(snapToCareDay(MON, [SUN, TUE], 'succulent', today)).toBe('2026-12-08');
    expect(snapToCareDay(MON, [THU], 'succulent', today)).toBe('2026-12-10');
  });

  test('herbs and ferns never move later', () => {
    expect(snapToCareDay(MON, [TUE], 'herb', today)).toBe(MON);
    expect(snapToCareDay(MON, [SUN], 'fern', today)).toBe('2026-12-06');
  });

  test('gives up outside the tolerance', () => {
    expect(snapToCareDay(MON, [FRI, SAT], 'tropical', today)).toBe(MON);
    expect(snapToCareDay(MON, [WED], 'tropical', today)).toBe(MON);
  });

  test('never snaps into the past', () => {
    expect(snapToCareDay(MON, [SUN, TUE], 'tropical', MON)).toBe('2026-12-08');
  });
});

describe('labels and estimates', () => {
  test('relativeDayLabel', () => {
    expect(relativeDayLabel(MON, MON)).toBe('Today');
    expect(relativeDayLabel('2026-12-08', MON)).toBe('Tomorrow');
    expect(relativeDayLabel('2026-12-06', MON)).toBe('Yesterday');
    expect(relativeDayLabel('2026-12-10', MON)).toBe('In 3 days');
    expect(relativeDayLabel('2026-12-04', MON)).toBe('3 days ago');
  });

  test('estimateMinutes', () => {
    expect(estimateMinutes([])).toBe(0);
    expect(estimateMinutes(['rotate'])).toBe(1);
    expect(estimateMinutes(['water', 'water', 'water'])).toBe(2);
  });
});
