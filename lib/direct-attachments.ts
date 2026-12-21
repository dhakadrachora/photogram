import { compressImageToWebP } from './cloudinary';
import { supabase } from './supabase';
import { checkUploadPermission, MAX_PHOTO_BYTES } from './uploadPermissions';

const PRIVATE_BUCKET = 'pg-private-dm';
const UUID = '[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const attachmentPath = new RegExp(`^${UUID}/${UUID}/${UUID}\\.webp$`);

export async function uploadDirectAttachment(file: File, sender: string, receiver: string) {
  const permission = checkUploadPermission('allow_chat_images', file);
  if (!permission.allowed) throw new Error(permission.reason);
  const path = `${sender}/${receiver}/${crypto.randomUUID()}.webp`;
  if (!attachmentPath.test(path) || sender === receiver) throw new Error('Choose a different conversation.');
  const { blob } = await compressImageToWebP(file);
  if (blob.type !== 'image/webp' || !blob.size || blob.size > MAX_PHOTO_BYTES) {
    throw new Error('This photo could not be prepared.');
  }
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, blob, {
    upsert: false,
    contentType: 'image/webp',
    cacheControl: '0',
  });
  if (error) throw new Error('The private photo could not be uploaded. Please try again.');
  return path;
}

export async function loadDirectAttachment(path: string, signal: AbortSignal): Promise<Blob> {
  if (!attachmentPath.test(path)) throw new Error('Photo unavailable.');
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).download(path, {}, {
    signal,
    cache: 'no-store',
  });
  if (error || !data || data.type !== 'image/webp' || !data.size || data.size > MAX_PHOTO_BYTES) {
    throw new Error('Photo unavailable.');
  }
  return data;
}
