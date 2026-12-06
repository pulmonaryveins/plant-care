import { Directory, File, Paths } from 'expo-file-system';

// Native (Expo Go): photos live in the app's document directory; the DB stores file names only.
// The web version is photoStore.web.ts; both export the same functions.
const photoDir = () => new Directory(Paths.document, 'photos');
const newName = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;

/** Copies a captured/picked image into app storage and returns its file name. */
export async function savePhoto(sourceUri: string): Promise<string> {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const name = newName();
  await new File(sourceUri).copy(new File(dir, name));
  return name;
}

export async function getPhotoUri(name: string): Promise<string> {
  return new File(photoDir(), name).uri;
}

export async function readPhotoBlob(name: string): Promise<Blob> {
  return (await fetch(new File(photoDir(), name).uri)).blob();
}

export async function readPhotoBase64(name: string): Promise<string | null> {
  const f = new File(photoDir(), name);
  return f.exists ? f.base64() : null;
}

/** Writes a photo under a known name (backup restore). */
export async function writePhotoBase64(name: string, base64: string): Promise<void> {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const f = new File(dir, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(base64, { encoding: 'base64' });
}

export async function deletePhoto(name: string | null | undefined): Promise<void> {
  if (!name) return;
  const f = new File(photoDir(), name);
  if (f.exists) f.delete();
}

export async function deleteAllPhotos(): Promise<void> {
  const dir = photoDir();
  if (dir.exists) dir.delete();
}
