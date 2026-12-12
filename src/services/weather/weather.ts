import type { IconName } from '@/components/ui';

// Forecast from Open-Meteo (free, no key, CORS-enabled; data CC BY 4.0, attribution shown on screen).
// Opt-in: only the rounded location is sent, nothing about the plants.

export type TempUnit = 'celsius' | 'fahrenheit';

export interface DayForecast {
  day: string; // YYYY-MM-DD, local to the location
  code: number;
  max: number;
  min: number;
  rainChance: number; // %
  uv: number;
}

export interface Forecast {
  unit: TempUnit;
  current: { temp: number; humidity: number; code: number };
  days: DayForecast[];
}

/** About 10 km: enough for weather, vague enough to not pinpoint a home. */
export const roundCoord = (n: number) => Math.round(n * 10) / 10;

/** Fahrenheit for the US and a few others, Celsius everywhere else. */
export function defaultUnit(locale: string): TempUnit {
  const region = locale.split(/[-_]/)[1]?.toUpperCase();
  return region && ['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW'].includes(region) ? 'fahrenheit' : 'celsius';
}

export function forecastUrl(lat: number, lon: number, unit: TempUnit): string {
  const q = new URLSearchParams({
    latitude: String(roundCoord(lat)),
    longitude: String(roundCoord(lon)),
    current: 'temperature_2m,relative_humidity_2m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max',
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: unit,
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

interface Raw {
  current: { temperature_2m: number; relative_humidity_2m: number; weather_code: number };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
    uv_index_max: (number | null)[];
  };
}

export function parseForecast(raw: Raw, unit: TempUnit): Forecast {
  const d = raw.daily;
  return {
    unit,
    current: { temp: raw.current.temperature_2m, humidity: raw.current.relative_humidity_2m, code: raw.current.weather_code },
    days: d.time.map((day, i) => ({
      day,
      code: d.weather_code[i],
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      rainChance: d.precipitation_probability_max[i] ?? 0,
      uv: d.uv_index_max[i] ?? 0,
    })),
  };
}

export async function fetchForecast(lat: number, lon: number, unit: TempUnit): Promise<Forecast> {
  const res = await fetch(forecastUrl(lat, lon, unit));
  if (!res.ok) throw new Error(`weather ${res.status}`);
  return parseForecast((await res.json()) as Raw, unit);
}

/** WMO weather code → words + icon. */
export function describeWeather(code: number): { label: string; icon: IconName } {
  if (code === 0) return { label: 'Clear', icon: 'sunny-outline' };
  if (code <= 2) return { label: 'Partly cloudy', icon: 'partly-sunny-outline' };
  if (code === 3) return { label: 'Cloudy', icon: 'cloud-outline' };
  if (code <= 48) return { label: 'Fog', icon: 'cloud-outline' };
  if (code <= 57) return { label: 'Drizzle', icon: 'rainy-outline' };
  if (code <= 67) return { label: 'Rain', icon: 'rainy-outline' };
  if (code <= 77) return { label: 'Snow', icon: 'snow-outline' };
  if (code <= 82) return { label: 'Showers', icon: 'rainy-outline' };
  if (code <= 86) return { label: 'Snow showers', icon: 'snow-outline' };
  return { label: 'Thunderstorm', icon: 'thunderstorm-outline' };
}

export interface WeatherTip {
  icon: IconName;
  title: string;
  text: string;
}

const toC = (t: number, unit: TempUnit) => (unit === 'fahrenheit' ? ((t - 32) * 5) / 9 : t);

/** Plain advice for indoor plants from the next few days of weather. Most important first; at most 4. */
export function weatherTips(f: Forecast): WeatherTip[] {
  const next = f.days.slice(0, 3);
  if (next.length === 0) return [];
  const hot = Math.max(...next.map((d) => toC(d.max, f.unit)));
  const cold = Math.min(...next.map((d) => toC(d.min, f.unit)));
  const gloomy = next.filter((d) => d.code >= 3).length >= 2;
  const sunny = next.filter((d) => d.code <= 1).length >= 2;
  const uv = Math.max(...next.map((d) => d.uv));
  const tips: WeatherTip[] = [];
  if (hot >= 30) tips.push({ icon: 'thermometer-outline', title: 'Hot days ahead', text: 'Soil dries faster. Check it a day early, and pull plants back from hot windows.' });
  if (cold <= 5) tips.push({ icon: 'snow-outline', title: 'Cold nights', text: 'Move plants off cold windowsills and away from drafty doors. Water a little less.' });
  if (f.current.humidity < 35) tips.push({ icon: 'water-outline', title: 'Dry air', text: 'Ferns and calatheas may get brown tips. Group plants together or set them on a tray of wet pebbles.' });
  if (gloomy) tips.push({ icon: 'cloud-outline', title: 'Grey days', text: 'Less light means plants drink less. Only water when the top of the soil is dry.' });
  if (sunny && uv >= 6) tips.push({ icon: 'sunny-outline', title: 'Strong sun', text: 'Plants right against a south or west window can scorch. A sheer curtain helps.' });
  if (tips.length === 0) tips.push({ icon: 'leaf-outline', title: 'Easy plant weather', text: 'Nothing special to do. Keep to your normal schedule.' });
  return tips.slice(0, 4);
}
