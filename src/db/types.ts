export type PlantStatus = 'healthy' | 'watch' | 'attention';
export type TaskKind = 'water' | 'plan_step' | 'feed' | 'rotate';
export type CheckInCadence = 'weekly' | 'every3days' | 'daily';
export type Category = 'tropical' | 'succulent' | 'herb' | 'fern' | 'flowering' | 'orchid';
export type PetSafety = 'safe' | 'mild' | 'toxic';
export type Appearance = 'system' | 'light' | 'dark';

/** Local calendar day, `YYYY-MM-DD`. */
export type DayKey = string;

export interface Plant {
  id: number;
  nickname: string;
  speciesKey: string;
  location: string | null;
  status: PlantStatus;
  photoFile: string | null;
  addedAt: string;
  waterIntervalDays: number;
  nextWaterDate: DayKey;
  recovered: boolean;
  archived: boolean;
}

export interface CheckIn {
  id: number;
  plantId: number;
  date: string;
  plantPhotoFile: string | null;
  rootPhotoFile: string | null;
  resultStatus: PlantStatus;
  title: string;
  body: string;
  confidence: number;
  symptomTags: string[];
  followUpAnswer: string | null;
}

export interface CareTask {
  id: number;
  plantId: number;
  kind: TaskKind;
  title: string;
  stepIndex: number | null;
  dueDate: DayKey;
  doneAt: string | null;
}

export interface PlanStep {
  id: number;
  plantId: number;
  ord: number;
  text: string;
  done: boolean;
}

export interface CareLogEntry {
  id: number;
  plantId: number;
  date: string;
  text: string;
}

export interface Settings {
  onboardingDone: boolean;
  cameraAllowed: boolean;
  notificationsAllowed: boolean;
  /** `HH:mm` */
  digestTime: string;
  /** 0 = Sunday … 6 = Saturday */
  careDays: number[];
  checkInCadence: CheckInCadence;
  vacationUntil: DayKey | null;
  /** Send plant photos to Pl@ntNet for identification (web only). Off unless the user turns it on. */
  onlineRecognition: boolean;
  /** Answer open chat questions with Google Gemini (web only). Off unless the user turns it on. */
  smartChat: boolean;
  /** Light or dark look; 'system' follows the phone. */
  appearance: Appearance;
  /** Approximate spot (rounded to ~10 km) for the weather forecast, sent to Open-Meteo. Null = weather off. */
  weatherLocation: { lat: number; lon: number } | null;
}

export const DEFAULT_SETTINGS: Settings = {
  onboardingDone: false,
  cameraAllowed: false,
  notificationsAllowed: false,
  digestTime: '08:00',
  careDays: [0, 1, 2, 3, 4, 5, 6],
  checkInCadence: 'weekly',
  vacationUntil: null,
  onlineRecognition: false,
  smartChat: false,
  appearance: 'system',
  weatherLocation: null,
};

export interface ChatMessage {
  id: number;
  date: string;
  role: 'user' | 'assistant';
  text: string;
  plantContext: number | null;
  /** JSON of the assistant's action button, if any. */
  action: string | null;
}
