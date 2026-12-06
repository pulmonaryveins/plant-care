import data from '@/data/careBook.json';
import type { Category, PetSafety } from '@/db/types';

export interface CareProfile {
  key: string;
  commonName: string;
  scientificName: string | null;
  category: Category;
  waterIntervalDays: number;
  waterText: string;
  lightText: string;
  petSafety: PetSafety;
  petText: string;
  notes: string | null;
  /** Short visual description, used to recognise the plant in photos. */
  looksLike?: string;
  /** Scientific names an online identifier may return: species (2 words), genus or family (1 word). */
  latin?: string[];
}

const species = data.species as CareProfile[];
const byKey = new Map(species.map((s) => [s.key, s]));

export const allSpecies: readonly CareProfile[] = species;

/** Known species, or the category default for anything the care book doesn't list yet. */
export function getCareProfile(key: string, category: Category = 'tropical'): CareProfile {
  const known = byKey.get(key);
  if (known) return known;
  const d = data.categoryDefaults[category];
  return {
    key,
    commonName: key,
    scientificName: null,
    category,
    waterIntervalDays: d.waterIntervalDays,
    waterText: d.waterText,
    lightText: d.lightText,
    petSafety: d.petSafety as PetSafety,
    petText: d.petText,
    notes: null,
  };
}
