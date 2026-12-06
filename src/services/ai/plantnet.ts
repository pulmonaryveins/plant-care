import { Platform } from 'react-native';

import { allSpecies, type CareProfile } from '@/services/care/careBook';
import { readPhotoBlob } from '@/services/photos/photoStore';
import type { SpeciesMatch } from './index';

/** One Pl@ntNet result, as trimmed by api/identify.js. */
export interface OnlineResult {
  score: number;
  scientificName: string;
  genus: string;
  family: string;
  commonNames: string[];
}

export interface OnlineIdentification {
  /** Care book species, best first (scores of results that map to the same species are added up). */
  matches: SpeciesMatch[];
  /** Pl@ntNet's own top answer, even when the care book doesn't know it. Null when no plant was found. */
  top: OnlineResult | null;
}

export type OnlineError = 'not_configured' | 'quota' | 'offline' | 'failed';

/** Online recognition needs the Vercel function, so it only exists in the web build. */
export const onlineAvailable = Platform.OS === 'web';

const norm = (s: string) => s.trim().toLowerCase();

/** Which care book species a Pl@ntNet result means: exact species beats genus beats family. */
export function careSpeciesFor(r: Pick<OnlineResult, 'scientificName' | 'genus' | 'family'>): CareProfile | null {
  const name = norm(r.scientificName).split(' ').slice(0, 2).join(' ');
  const genus = norm(r.genus || name.split(' ')[0]);
  const family = norm(r.family);
  let best: { s: CareProfile; rank: number } | null = null;
  for (const s of allSpecies) {
    for (const alias of (s.latin ?? []).map(norm)) {
      const rank = alias.includes(' ') ? (alias === name ? 3 : 0) : alias === genus ? 2 : alias === family ? 1 : 0;
      if (rank && (!best || rank > best.rank)) best = { s, rank };
    }
  }
  return best?.s ?? null;
}

export function mapResults(results: OnlineResult[]): OnlineIdentification {
  const scores = new Map<string, number>();
  for (const r of results) {
    const s = careSpeciesFor(r);
    if (s) scores.set(s.key, (scores.get(s.key) ?? 0) + r.score);
  }
  const matches = [...scores]
    .map(([speciesKey, confidence]) => ({ speciesKey, confidence: Math.min(1, confidence) }))
    .sort((a, b) => b.confidence - a.confidence);
  return { matches, top: results[0] ?? null };
}

/** Sends the stored photo to Pl@ntNet through our own server function. Throws an OnlineError string on failure. */
export async function identifyOnline(photo: string): Promise<OnlineIdentification> {
  const blob = await readPhotoBlob(photo);
  let res: Response;
  try {
    res = await fetch('/api/identify', { method: 'POST', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
  } catch {
    throw 'offline' satisfies OnlineError;
  }
  if (res.status === 503) throw 'not_configured' satisfies OnlineError;
  if (res.status === 429) throw 'quota' satisfies OnlineError;
  if (!res.ok) throw 'failed' satisfies OnlineError;
  const data = (await res.json()) as { results: OnlineResult[] };
  return mapResults(data.results ?? []);
}

export const ONLINE_ERROR_TEXT: Record<OnlineError, string> = {
  not_configured: 'Online recognition is not set up on this site yet, so the on-phone recognition was used.',
  quota: 'Online recognition hit its daily limit, so the on-phone recognition was used. It resets at midnight UTC.',
  offline: 'No internet connection, so the on-phone recognition was used.',
  failed: 'Online recognition did not answer, so the on-phone recognition was used.',
};
