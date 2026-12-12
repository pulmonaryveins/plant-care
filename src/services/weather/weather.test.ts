import { defaultUnit, describeWeather, forecastUrl, parseForecast, roundCoord, weatherTips, type Forecast } from './weather';

const day = (over: Partial<Forecast['days'][number]> = {}) => ({ day: '2026-12-07', code: 1, max: 22, min: 14, rainChance: 10, uv: 3, ...over });
const forecast = (days: Forecast['days'], humidity = 50, unit: Forecast['unit'] = 'celsius'): Forecast => ({ unit, current: { temp: 20, humidity, code: 1 }, days });

test('location is rounded to about 10 km before it is sent', () => {
  expect(roundCoord(51.50735)).toBe(51.5);
  expect(roundCoord(-0.12776)).toBe(-0.1);
  const url = forecastUrl(51.50735, -0.12776, 'celsius');
  expect(url).toContain('latitude=51.5');
  expect(url).toContain('longitude=-0.1');
  expect(url).not.toContain('51.507');
});

test('unit follows the region', () => {
  expect(defaultUnit('en-US')).toBe('fahrenheit');
  expect(defaultUnit('en-GB')).toBe('celsius');
  expect(defaultUnit('nl')).toBe('celsius');
});

test('weather codes have words', () => {
  expect(describeWeather(0).label).toBe('Clear');
  expect(describeWeather(63).label).toBe('Rain');
  expect(describeWeather(95).label).toBe('Thunderstorm');
});

test('tips: heat, cold (in °F too), dry air, grey days; calm weather gets one easy tip', () => {
  expect(weatherTips(forecast([day({ max: 33 }), day(), day()])).map((t) => t.title)).toEqual(['Hot days ahead']);
  expect(weatherTips(forecast([day({ min: 38, max: 50 }), day({ min: 45, max: 55 }), day({ min: 45, max: 55 })], 50, 'fahrenheit'))[0].title).toBe('Cold nights');
  expect(weatherTips(forecast([day(), day(), day()], 25)).map((t) => t.title)).toEqual(['Dry air']);
  expect(weatherTips(forecast([day({ code: 3 }), day({ code: 61 }), day()])).map((t) => t.title)).toEqual(['Grey days']);
  expect(weatherTips(forecast([day({ code: 2 }), day({ code: 2 }), day({ code: 2 })])).map((t) => t.title)).toEqual(['Easy plant weather']);
});

test('parses the Open-Meteo response', () => {
  const f = parseForecast(
    {
      current: { temperature_2m: 18, relative_humidity_2m: 60, weather_code: 2 },
      daily: { time: ['2026-12-07'], weather_code: [61], temperature_2m_max: [19], temperature_2m_min: [9], precipitation_probability_max: [null], uv_index_max: [2] },
    },
    'celsius',
  );
  expect(f.current).toEqual({ temp: 18, humidity: 60, code: 2 });
  expect(f.days[0]).toEqual({ day: '2026-12-07', code: 61, max: 19, min: 9, rainChance: 0, uv: 2 });
});
