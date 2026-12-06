import { allSpecies } from '@/services/care/careBook';
import type { PlantIdentifier } from './index';

/** Stable small hash so the same photo always gives the same mock answer. */
export function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Used where the model can't run (Expo Go). `real: false` tells the UI not to show these as findings;
 * it exists so the code paths stay testable.
 */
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
    return { isPlant: true, plantScore: 1, matches, symptoms: [] };
  },
};
