import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';

import { fromDayKey, toDayKey } from '@/services/scheduling/dates';
import { defaultUnit, describeWeather, fetchForecast, roundCoord, weatherTips, type Forecast } from '@/services/weather/weather';
import { saveSetting, useAppStore } from '@/store/app';
import { hexAlpha, radius, space, useColors } from '@/theme';
import { AppText, Card, PrimaryButton, SectionTitle } from './ui';

type Result = { key: string; forecast?: Forecast; error?: boolean };

const unit = defaultUnit(typeof navigator !== 'undefined' ? navigator.language : 'en-US');
const deg = (n: number) => `${Math.round(n)}°`;

/**
 * Weather forecast with plain tips for indoor plants. Opt-in: nothing is sent until the user shares their
 * location, which is rounded to about 10 km and sent only to Open-Meteo.
 */
export function WeatherPanel() {
  const db = useSQLiteContext();
  const c = useColors();
  const location = useAppStore((s) => s.settings.weatherLocation);
  const [result, setResult] = useState<Result | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const key = location ? `${location.lat},${location.lon},${retry}` : '';

  useEffect(() => {
    if (!location) return;
    let live = true;
    fetchForecast(location.lat, location.lon, unit).then(
      (forecast) => live && setResult({ key, forecast }),
      () => live && setResult({ key, error: true }),
    );
    return () => {
      live = false;
    };
  }, [location, key]);

  const share = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocError('This browser cannot share a location.');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void saveSetting(db, 'weatherLocation', { lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude) });
      },
      (err) => {
        setLocating(false);
        setLocError(err.code === err.PERMISSION_DENIED ? 'Location is blocked. Allow it for this site in Settings → Safari → Location.' : 'Could not find your location. Try again.');
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60 * 60 * 1000 },
    );
  };

  if (!location) {
    return (
      <Card style={{ gap: space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: radius.small, backgroundColor: c.waterSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="partly-sunny-outline" size={26} color={c.waterText} />
        </View>
        <AppText variant="title">See the weather for your plants</AppText>
        <AppText color="textSecondary">
          Heat, cold, dry air and grey days change how much your plants drink. Share your approximate location to get a 7-day
          forecast with simple tips.
        </AppText>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
          <Ionicons name="lock-closed-outline" size={16} color={c.textSecondary} style={{ marginTop: 2 }} />
          <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
            Your location is rounded to about 10 km and sent only to Open-Meteo, a free weather service. Nothing about your plants
            leaves this phone. You can turn it off here at any time.
          </AppText>
        </View>
        {locError ? (
          <AppText variant="caption" color="attentionText" aria-live="polite">
            {locError}
          </AppText>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label={locating ? 'Finding you…' : 'Use my location'} icon="navigate-outline" disabled={locating} onPress={share} />
        </View>
      </Card>
    );
  }

  const current = result?.key === key ? result : null;
  const turnOff = () => saveSetting(db, 'weatherLocation', null);

  if (!current) {
    return (
      <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
        <ActivityIndicator color={c.brand} accessibilityLabel="Loading the forecast" />
      </Card>
    );
  }

  if (current.error || !current.forecast) {
    return (
      <Card style={{ gap: space.md }}>
        <AppText variant="headline">Couldn&apos;t load the forecast</AppText>
        <AppText color="textSecondary">Check your connection and try again. Your plant schedule works without it.</AppText>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <PrimaryButton label="Try again" icon="refresh" variant="secondary" onPress={() => setRetry((n) => n + 1)} />
        </View>
        <TurnOff onPress={turnOff} />
      </Card>
    );
  }

  const f = current.forecast;
  const now = describeWeather(f.current.code);
  const todayKey = toDayKey(new Date());
  const tips = weatherTips(f);

  return (
    <>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <View style={{ width: 64, height: 64, borderRadius: radius.small, backgroundColor: c.waterSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={now.icon} size={34} color={c.waterText} />
        </View>
        <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`Now: ${deg(f.current.temp)}, ${now.label}, humidity ${f.current.humidity}%`}>
          <AppText variant="caption" color="textSecondary">
            Now, near you
          </AppText>
          <AppText variant="largeTitle">{deg(f.current.temp)}</AppText>
          <AppText color="textSecondary">
            {now.label} · Humidity {f.current.humidity}%
          </AppText>
        </View>
      </Card>

      <View style={{ gap: space.md }}>
        <SectionTitle caption="For plants indoors, from the next 3 days">What to do</SectionTitle>
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {tips.map((t, i) => (
            <View key={t.title} style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.border }}>
              <View style={{ width: 36, height: 36, borderRadius: radius.small, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={t.icon} size={19} color={c.brandText} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">{t.title}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {t.text}
                </AppText>
              </View>
            </View>
          ))}
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <SectionTitle caption="High and low, chance of rain">7-day forecast</SectionTitle>
        <Card style={{ gap: 0, paddingVertical: space.xs }}>
          {f.days.map((d, i) => {
            const w = describeWeather(d.code);
            const name = d.day === todayKey ? 'Today' : fromDayKey(d.day).toLocaleDateString('en-US', { weekday: 'short' });
            return (
              <View
                key={d.day}
                accessible
                accessibilityLabel={`${name}: ${w.label}, high ${deg(d.max)}, low ${deg(d.min)}, ${d.rainChance}% chance of rain`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.border }}>
                <AppText style={{ width: 52, fontWeight: d.day === todayKey ? '600' : '400' }}>{name}</AppText>
                <Ionicons name={w.icon} size={20} color={c.waterText} />
                <AppText color="textSecondary" numberOfLines={1} style={{ flex: 1 }}>
                  {w.label}
                </AppText>
                <AppText variant="caption" color="waterText" style={{ width: 36, textAlign: 'right' }}>
                  {d.rainChance >= 20 ? `${d.rainChance}%` : ''}
                </AppText>
                <AppText style={{ width: 72, textAlign: 'right' }}>
                  <AppText variant="headline">{deg(d.max)}</AppText>
                  <AppText color="textSecondary"> {deg(d.min)}</AppText>
                </AppText>
              </View>
            );
          })}
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
          <Pressable onPress={() => Linking.openURL('https://open-meteo.com/')} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText variant="caption" color="textSecondary" style={{ textDecorationLine: 'underline', textDecorationColor: hexAlpha(c.textSecondary, 0.5) }}>
              Weather data by Open-Meteo.com
            </AppText>
          </Pressable>
          <TurnOff onPress={turnOff} />
        </View>
      </View>
    </>
  );
}

function TurnOff({ onPress }: { onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Stop using my location for weather" style={{ minHeight: 44, justifyContent: 'center' }}>
      <AppText variant="caption" style={{ color: c.attentionText, fontWeight: '600' }}>
        Turn off weather
      </AppText>
    </Pressable>
  );
}
