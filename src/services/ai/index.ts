import { allSpecies } from '@/services/care/careBook';

export type Symptom =
  | 'yellow_leaves'
  | 'dry_soil'
  | 'soft_leaves'
  | 'root_rot'
  | 'brown_tips'
  | 'pests'
  | 'low_light'
  | 'overwatering'
  | 'limp_leaves';

export interface SpeciesMatch {
  speciesKey: string;
  confidence: number;
}

export interface SymptomTag {
  tag: Symptom;
  confidence: number;
}

export interface PlantIdentifier {
  identify(photoUri: string): Promise<SpeciesMatch[]>;
}

export interface HealthAnalyzer {
  analyze(plantUri: string, rootUri?: string): Promise<SymptomTag[]>;
}

/** Stable small hash so the same photo always gives the same mock answer. */
export function hash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic stand-in until a real on-device model exists (needs a paid-account dev build). */
export const mockIdentifier: PlantIdentifier = {
  async identify(photoUri) {
    const h = hash(photoUri);
    const n = allSpecies.length;
    const top = 0.78 + (h % 15) / 100;
    return [
      { speciesKey: allSpecies[h % n].key, confidence: top },
      { speciesKey: allSpecies[(h + 3) % n].key, confidence: Math.round((1 - top) * 60) / 100 },
      { speciesKey: allSpecies[(h + 5) % n].key, confidence: Math.round((1 - top) * 30) / 100 },
    ];
  },
};

export const mockHealthAnalyzer: HealthAnalyzer = {
  async analyze(plantUri, rootUri) {
    const bucket = hash(plantUri + (rootUri ?? '')) % 10;
    if (bucket <= 5) return [];
    if (bucket === 6) return [{ tag: 'yellow_leaves', confidence: 0.74 }];
    if (bucket === 7) return [{ tag: 'dry_soil', confidence: 0.81 }];
    if (bucket === 8) return [{ tag: 'brown_tips', confidence: 0.52 }];
    return rootUri ? [{ tag: 'root_rot', confidence: 0.83 }] : [{ tag: 'soft_leaves', confidence: 0.66 }];
  },
};

// The one place to swap in real models later.
export const identifier: PlantIdentifier = mockIdentifier;
export const healthAnalyzer: HealthAnalyzer = mockHealthAnalyzer;
