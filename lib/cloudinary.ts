import { MAX_PHOTO_BYTES, checkUploadPermission, isPhotoFileType, UploadCategory } from '@/lib/uploadPermissions';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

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
  TARGET_COMPRESSED_IMAGE_BYTES: 110 * 1024, // 110 KB max for Supabase storage fallback
};

/**
 * Compresses an image file client-side to WebP format under targetMaxBytes (110 KB)
 * using an HTML5 Canvas without losing visual clarity.
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 1280,
  targetMaxBytes = 110 * 1024
): Promise<{ blob: Blob; width: number; height: number }> {
  // If not in browser environment or if already small WebP, return as is
  if (typeof window === 'undefined') {
    return { blob: file, width: 1080, height: 1080 };
  }

  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      // Downscale if exceeds maxDimension
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx || width < 1 || height < 1) {
        reject(new Error('This photo could not be decoded. Choose a different photo.'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      // Iteratively optimize WebP quality until under 110KB
      let quality = 0.82;
      const attemptCompression = () => {
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.type !== 'image/webp') {
              reject(new Error('This browser could not encode the photo as WebP.'));
              return;
            }
            if (blob.size > targetMaxBytes && quality <= 0.42 && Math.max(width,height) > 160) {
              width = Math.max(1, Math.floor(width * 0.75));
              height = Math.max(1, Math.floor(height * 0.75));
              canvas.width = width;
              canvas.height = height;
              ctx.drawImage(img, 0, 0, width, height);
              quality = 0.72;
              attemptCompression();
            } else if (blob.size <= targetMaxBytes) {
              resolve({ blob, width, height });
            } else {
              if (quality <= 0.42) {
                reject(new Error('Unable to optimize this image. Try another photo.'));
                return;
              }
              quality -= 0.12;
              attemptCompression();
            }
          },
          'image/webp',
          quality
        );
      };

      attemptCompression();
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('This photo could not be decoded. Choose a supported image.'));
    };

    img.src = objectUrl;
  });
}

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
  const validation = validateFreeTierMedia(file, category);
  if (!validation.valid) {
    throw new Error(validation.error || 'Upload restricted.');
  }

  // ==============================================================
  // STRATEGY 1: Real Cloudinary Upload (if keys exist in .env.local)
  // ==============================================================
  const avatar = category === 'allow_profile_photos';
  const compressed = await compressImageToWebP(file, avatar ? 448 : 1280, avatar ? 42 * 1024 : FREE_TIER_LIMITS.TARGET_COMPRESSED_IMAGE_BYTES);
  if (compressed.blob.size > MAX_PHOTO_BYTES) throw new Error('Photo exceeds 2 MB.');
  if (isCloudinaryAvailable && CLOUD_NAME && UPLOAD_PRESET) {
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
      if (window.crypto?.subtle && (avatar || category === 'allow_image_posts' || category === 'allow_carousel_images')) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('Sign in again before uploading.');
        const digest = await crypto.subtle.digest('SHA-256', await compressed.blob.arrayBuffer());
        folder += '/' + session.user.id;
        filename = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('') + '.webp';
        reusable = true;
      }
      const filePath = folder + '/' + filename;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('media')
        .upload(filePath, compressed.blob, {
          cacheControl: '31536000',
          contentType: 'image/webp',
          upsert: false,
        });

      let reused = false;
      if (uploadError && reusable) {
        // A conflict or lost response alone is insufficient. Check owner-visible metadata.
        const existing = await supabase.storage.from('media').list(folder, {search: filename, limit: 2});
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
        format: file.type.split('/')[1],
        width: 1080,
        height: 1080,
        bytes: file.size,
      });
    };
    reader.readAsDataURL(file);
  });
}

export default uploadToCloudinary;
