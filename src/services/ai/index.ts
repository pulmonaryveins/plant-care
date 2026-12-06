export type Symptom =
  | 'yellow_leaves'
  | 'dry_soil'
  | 'soft_leaves'
  | 'root_rot'
  | 'brown_tips'
  | 'pests'
  | 'leaf_spots'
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

export interface IdentifyResult {
  /** False when the photo doesn't look like a plant at all (person, room, food, screen…). */
  isPlant: boolean;
  /** 0–1: how plant-like the photo is. */
  plantScore: number;
  /** Ranked best first. */
  matches: SpeciesMatch[];
  /** Problems visible in the photo (only pests and leaf spots/mildew are reliable enough). */
  symptoms: SymptomTag[];
}

/** Photos are passed by stored file name (see services/photos/photoStore). */
export interface PlantIdentifier {
  identify(photo: string): Promise<IdentifyResult>;
  /** Loads the model ahead of time (first run downloads it). Reports download progress 0–1. */
  prepare(onProgress?: (fraction: number) => void): Promise<void>;
  /** False where the model can't run (Expo Go): the UI then skips photo analysis and says so. */
  readonly real: boolean;
}

export { mockIdentifier } from './mock';
export { identifier } from './identifier';
