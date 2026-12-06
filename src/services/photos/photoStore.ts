import { Directory, File, Paths } from 'expo-file-system';

// Photos live in the app's document directory (iOS data protection applies); the DB stores file names only.
const photoDir = () => new Directory(Paths.document, 'photos');

/** Copies a captured/picked image into app storage and returns its file name. */
export async function savePhoto(sourceUri: string): Promise<string> {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await new File(sourceUri).copy(new File(dir, name));
  return name;
}

export const photoUri = (name: string) => new File(photoDir(), name).uri;
export const photoFile = (name: string) => new File(photoDir(), name);

export function deletePhoto(name: string | null | undefined) {
  if (!name) return;
  const f = new File(photoDir(), name);
  if (f.exists) f.delete();
}

export function deleteAllPhotos() {
  const dir = photoDir();
  if (dir.exists) dir.delete();
}

/** Writes a photo under a known name (backup restore). */
export async function writePhotoBase64(name: string, base64: string) {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const f = new File(dir, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(base64, { encoding: 'base64' });
}
