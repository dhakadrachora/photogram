import { MAX_PHOTO_BYTES, checkUploadPermission, isPhotoFileType, UploadCategory } from '@/lib/uploadPermissions';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { withDeadline } from '@/lib/requestDeadline';
import { compressImageToWebP, FEED_MAX_PHOTO_DIMENSION, FEED_TARGET_PHOTO_BYTES } from '@/lib/photoCompression';
export { compressImageToWebP } from '@/lib/photoCompression';

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  resource_type: 'image';
  format: string;
  width: number;
  height: number;
  bytes: number;
}

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

// True only if real, non-placeholder credentials are provided
export const isCloudinaryAvailable = Boolean(
  CLOUD_NAME &&
  CLOUD_NAME.trim() !== '' &&
  CLOUD_NAME !== 'demo' &&
  UPLOAD_PRESET &&
  UPLOAD_PRESET.trim() !== '' &&
  UPLOAD_PRESET !== 'insta_unsigned'
);

// Safety Limits
export const FREE_TIER_LIMITS = {
  MAX_IMAGE_BYTES: MAX_PHOTO_BYTES,
  TARGET_COMPRESSED_IMAGE_BYTES: FEED_TARGET_PHOTO_BYTES, // 110 KB max for Supabase storage fallback
};

/**
 * Validates file against upload permissions
 */
export function validateFreeTierMedia(
  file: File,
  category?: UploadCategory
): { valid: boolean; error?: string } {
  if (category) {
    const permCheck = checkUploadPermission(category, file);
    if (!permCheck.allowed) {
      return { valid: false, error: permCheck.reason };
    }
  }

  if (!isPhotoFileType(file.type)) {
    return { valid: false, error: 'Only photos can be uploaded.' };
  }

  if (!file.size || file.size > FREE_TIER_LIMITS.MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Choose a non-empty photo no larger than 2 MB.' };
  }

  return { valid: true };
}

/**
 * Tracks total uploaded media size locally for storage monitoring
 */
export function trackMediaUploadUsage(bytes: number) {
  if (typeof window === 'undefined') return;
  try {
    const current = Number(localStorage.getItem('photogram_total_uploaded_bytes') || '0');
    localStorage.setItem('photogram_total_uploaded_bytes', String(current + bytes));
  } catch {}
}

/**
 * Optimizes any Cloudinary URL automatically with f_auto,q_auto
 */
export function getOptimizedMediaUrl(url: string): string {
  if (!url || !url.includes('cloudinary.com')) {
    return url;
  }
  if (url.includes('/upload/')) {
    return url.replace('/upload/', '/upload/f_auto,q_auto/');
  }
  return url;
}

/**
 * Upload a photo using the configured storage provider.
 * 1. Cloudinary with WebP auto-compression if keys present.
 * 2. Supabase Storage 'media' bucket with client-side 110KB WebP compression if Cloudinary keys missing.
 * 3. Base64 Data URL if offline.
 */
export async function uploadToCloudinary(
  file: File,
  onProgress?: (progressPercent: number) => void,
  category?: UploadCategory
): Promise<CloudinaryUploadResult> {
  if (category !== "allow_profile_photos") throw new Error("Only profile DP uploads are supported.");
  if (!isSupabaseConfigured()) throw new Error("Connect to Photogram before uploading your DP.");
  const validation = validateFreeTierMedia(file, category);
  if (!validation.valid) {
    throw new Error(validation.error || 'Upload restricted.');
  }

  // ==============================================================
  // STRATEGY 1: Real Cloudinary Upload (if keys exist in .env.local)
  // ==============================================================
  const avatar = category === 'allow_profile_photos';
  const compressed = await withDeadline(compressImageToWebP(file, avatar ? 768 : FEED_MAX_PHOTO_DIMENSION, avatar ? 95 * 1024 : FREE_TIER_LIMITS.TARGET_COMPRESSED_IMAGE_BYTES), 15000, "Photo preparation timed out. Choose a smaller photo and retry.");
  if (compressed.blob.size > MAX_PHOTO_BYTES) throw new Error('Photo exceeds 2 MB.');
  if (!avatar && isCloudinaryAvailable && CLOUD_NAME && UPLOAD_PRESET) {
    try {
      if (onProgress) onProgress(15);
      const url = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;
      const formData = new FormData();
      formData.append('file', compressed.blob, 'photo.webp');
      formData.append('upload_preset', UPLOAD_PRESET);
      formData.append('folder', 'photogram_uploads');

      const res = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);

        if (xhr.upload && onProgress) {
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
              const percent = Math.round((e.loaded / e.total) * 100);
              onProgress(percent);
            }
          };
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText);
              resolve({
                secure_url: getOptimizedMediaUrl(data.secure_url),
                public_id: data.public_id,
                resource_type: 'image',
                format: data.format || 'webp',
                width: data.width || 1080,
                height: data.height || 1080,
                bytes: data.bytes || file.size,
              });
            } catch (parseErr) {
              reject(parseErr);
            }
          } else {
            reject(new Error(`Cloudinary returned status ${xhr.status}`));
          }
        };

        xhr.onerror = () => reject(new Error('Cloudinary network error'));
        xhr.timeout = 60000;
        xhr.ontimeout = () => reject(new Error('Photo upload timed out'));
        xhr.timeout = 20000;
        xhr.ontimeout = () => reject(new Error('Upload timed out'));
        xhr.send(formData);
      });

      trackMediaUploadUsage(res.bytes);
      if (onProgress) onProgress(100);
      return res;
    } catch (cloudinaryErr) {
      console.warn('Cloudinary upload failed, falling back to Supabase 110KB WebP:', cloudinaryErr);
    }
  }

  // ==============================================================
  // STRATEGY 2: Smart Client-Side 110KB WebP Supabase Upload
  // ==============================================================
  if (isSupabaseConfigured()) {
    try {
      if (onProgress) onProgress(30);


      if (onProgress) onProgress(60);
      // Reuse immutable WebP objects only within the same account and media category.
      let folder = category || 'media';
      let filename = Date.now() + '_' + Math.random().toString(36).slice(2) + '.webp';
      let reusable = false;
      if (!window.crypto?.subtle) throw new Error('Open Photogram in a secure browser to upload your DP.');
      if (avatar) {
        const { data: { session } } = await withDeadline(supabase.auth.getSession(), 10000, "Could not confirm your session. Try again.");
        if (!session) throw new Error('Sign in again before uploading.');
        const digest = await crypto.subtle.digest('SHA-256', await compressed.blob.arrayBuffer());
        folder += '/' + session.user.id;
        filename = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('') + '.webp';
        reusable = true;
      }
      const filePath = folder + '/' + filename;
      const { data: uploadData, error: uploadError } = await withDeadline(supabase.storage
        .from('media')
        .upload(filePath, compressed.blob, {
          cacheControl: '31536000',
          contentType: 'image/webp',
          upsert: false,
        }), 25000, 'Could not confirm photo upload. Retry the same photo.');

      let reused = false;
      if (uploadError && reusable) {
        // A conflict or lost response alone is insufficient. Check owner-visible metadata.
        const existing = await withDeadline(supabase.storage.from('media').list(folder, {search: filename, limit: 2}), 10000, 'Could not confirm the upload. Retry the same photo.');
        reused = !!existing.data?.some(row => row.name === filename &&
          Number(row.metadata?.size) === compressed.blob.size && row.metadata?.mimetype === 'image/webp');
      }
      if (reused || (!uploadError && uploadData)) {
        if (onProgress) onProgress(100);
        const { data: publicUrlData } = supabase.storage
          .from('media')
          .getPublicUrl(filePath);

        if (publicUrlData?.publicUrl) {
          if (!reused) trackMediaUploadUsage(compressed.blob.size);
          return {
            secure_url: publicUrlData.publicUrl,
            public_id: filePath,
            resource_type: 'image',
            format: 'webp',
            width: compressed.width,
            height: compressed.height,
            bytes: compressed.blob.size,
          };
        }
      } else if (uploadError) {
        console.warn('Supabase storage upload error:', uploadError.message);
      }
    } catch (sbErr) {
      console.warn('Supabase media bucket fallback note:', sbErr);
      if (sbErr instanceof Error) throw sbErr;
    }
  }

  // ==============================================================
  // Local preview is only available when no backend is configured.
  // ==============================================================
  if (isSupabaseConfigured()) {
    throw new Error('Could not save this file online. Please try again.');
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (onProgress) onProgress(100);
      const dataUrl = reader.result as string;
      resolve({
        secure_url: dataUrl,
        public_id: `offline_${Date.now()}`,
        resource_type: 'image',
        format: 'webp',
        width: compressed.width,
        height: compressed.height,
        bytes: compressed.blob.size,
      });
    };
    reader.readAsDataURL(compressed.blob);
  });
}

export default uploadToCloudinary;
