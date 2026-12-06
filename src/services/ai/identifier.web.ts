import type { IdentifyResult, PlantIdentifier } from './index';
import { readPhotoBlob } from '@/services/photos/photoStore';

type Reply =
  | { id?: number; type: 'result'; result: IdentifyResult | null }
  | { id?: number; type: 'error'; message: string }
  | { type: 'progress'; loaded: number; total: number };

// The worker lives in public/plant-id so it stays outside the app bundle (it imports the vendored runtime).
let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (r: IdentifyResult | null) => void; reject: (e: Error) => void }>();
const progressListeners = new Set<(fraction: number) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker('/plant-id/worker.js', { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'progress') {
        if (data.total) progressListeners.forEach((l) => l(data.loaded / data.total));
        return;
      }
      const p = data.id === undefined ? undefined : pending.get(data.id);
      if (!p || data.id === undefined) return;
      pending.delete(data.id);
      if (data.type === 'result') p.resolve(data.result);
      else p.reject(new Error(data.message));
    };
    worker.onerror = (e) => {
      const err = new Error(e.message || 'Plant recognition failed to start');
      pending.forEach((p) => p.reject(err));
      pending.clear();
      worker = null;
    };
  }
  return worker;
}

function call(type: 'warmup' | 'identify', blob?: Blob): Promise<IdentifyResult | null> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, type, blob });
  });
}

export const identifier: PlantIdentifier = {
  real: true,
  async prepare(onProgress) {
    if (onProgress) progressListeners.add(onProgress);
    try {
      await call('warmup');
    } finally {
      if (onProgress) progressListeners.delete(onProgress);
    }
  },
  async identify(photo) {
    const result = await call('identify', await readPhotoBlob(photo));
    if (!result) throw new Error('Plant recognition returned nothing');
    return result;
  },
};
