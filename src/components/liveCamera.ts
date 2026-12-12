import type { LiveStatus } from './liveCamera.web';

export type { LiveStatus };

/** Native uses expo-camera's CameraView instead; this stub keeps one import path. */
export function useLiveCamera(_enabled: boolean) {
  return { attach: (_el: unknown) => {}, capture: async (): Promise<string | null> => null, status: 'unavailable' as LiveStatus };
}
