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

/** Photos are passed by stored file name (see services/photos/photoStore). */
export interface PlantIdentifier {
  /** Ranked best first. */
  identify(photo: string): Promise<SpeciesMatch[]>;
  /** Loads the model ahead of time (first run downloads it). Reports download progress 0–1. */
  prepare(onProgress?: (fraction: number) => void): Promise<void>;
  /** False for the deterministic mock, so the UI can say so. */
  readonly real: boolean;
}

export interface HealthAnalyzer {
  analyze(plantPhoto: string, rootPhoto?: string): Promise<SymptomTag[]>;
}

export { mockHealthAnalyzer, mockIdentifier } from './mock';
export { identifier } from './identifier';
// ponytail: health check is still the mock; replace with questions or a trained model.
export { mockHealthAnalyzer as healthAnalyzer } from './mock';
