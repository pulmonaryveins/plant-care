// Web: photos are stored as JPEG blobs in IndexedDB (well supported in Safari, survives reloads).
// Same exports as photoStore.ts. The DB stores file names only.

const DB = 'plantcare-photos';
const STORE = 'photos';
const MAX_SIDE = 1280;

let dbPromise: Promise<IDBDatabase> | null = null;
const urls = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const newName = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;

/** Shrinks to MAX_SIDE and re-encodes as JPEG: smaller storage, and strips location metadata. */
async function shrink(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.82),
  );
}

export async function savePhoto(sourceUri: string): Promise<string> {
  const blob = await shrink(await (await fetch(sourceUri)).blob());
  const name = newName();
  await tx('readwrite', (s) => s.put(blob, name));
  return name;
}

export async function readPhotoBlob(name: string): Promise<Blob> {
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(name));
  if (!blob) throw new Error(`Photo ${name} not found`);
  return blob;
}

export async function getPhotoUri(name: string): Promise<string> {
  let url = urls.get(name);
  if (!url) {
    url = URL.createObjectURL(await readPhotoBlob(name));
    urls.set(name, url);
  }
  return url;
}

export async function readPhotoBase64(name: string): Promise<string | null> {
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(name));
  if (!blob) return null;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

export async function writePhotoBase64(name: string, base64: string): Promise<void> {
  const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
  await tx('readwrite', (s) => s.put(new Blob([bytes], { type: 'image/jpeg' }), name));
}

export async function deletePhoto(name: string | null | undefined): Promise<void> {
  if (!name) return;
  const url = urls.get(name);
  if (url) URL.revokeObjectURL(url);
  urls.delete(name);
  await tx('readwrite', (s) => s.delete(name));
}

export async function deleteAllPhotos(): Promise<void> {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  await tx('readwrite', (s) => s.clear());
}
