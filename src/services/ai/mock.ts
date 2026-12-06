import { allSpecies } from '@/services/care/careBook';
import type { HealthAnalyzer, PlantIdentifier } from './index';

/** Stable small hash so the same photo always gives the same mock answer. */
export function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic stand-in where the real model can't run (Expo Go). */
export const mockIdentifier: PlantIdentifier = {
  real: false,
  async prepare() {},
  async identify(photo) {
    const h = hash(photo);
    const n = allSpecies.length;
    const top = 0.78 + (h % 15) / 100;
    const matches = [
      { speciesKey: allSpecies[h % n].key, confidence: top },
      { speciesKey: allSpecies[(h + 3) % n].key, confidence: Math.round((1 - top) * 60) / 100 },
      { speciesKey: allSpecies[(h + 5) % n].key, confidence: Math.round((1 - top) * 30) / 100 },
    ];
    return { isPlant: true, plantScore: 1, matches };
  },
};

export const mockHealthAnalyzer: HealthAnalyzer = {
  async analyze(plantPhoto, rootPhoto) {
    const bucket = hash(plantPhoto + (rootPhoto ?? '')) % 10;
    if (bucket <= 5) return [];
    if (bucket === 6) return [{ tag: 'yellow_leaves', confidence: 0.74 }];
    if (bucket === 7) return [{ tag: 'dry_soil', confidence: 0.81 }];
    if (bucket === 8) return [{ tag: 'brown_tips', confidence: 0.52 }];
    return rootPhoto ? [{ tag: 'root_rot', confidence: 0.83 }] : [{ tag: 'soft_leaves', confidence: 0.66 }];
  },
};
