/** Photo upload categories managed by the app. */
export interface UploadPermissions {
  allow_profile_photos: boolean;
  allow_image_posts: boolean;
  allow_carousel_images: boolean;
  allow_photo_stories: boolean;
  allow_chat_images: boolean;
}

export type UploadCategory = keyof UploadPermissions;

export const DEFAULT_UPLOAD_PERMISSIONS: UploadPermissions = {
  allow_profile_photos: true,
  allow_image_posts: true,
  allow_carousel_images: true,
  allow_photo_stories: true,
  allow_chat_images: true,
};

const STORAGE_KEY = 'photogram_upload_permissions';

/**
 * Get current upload permissions from storage or fallback to defaults
 */
export function getUploadPermissions(): UploadPermissions {
  if (typeof window === 'undefined') {
    return DEFAULT_UPLOAD_PERMISSIONS;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Initialize with defaults if first time
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_UPLOAD_PERMISSIONS));
      return DEFAULT_UPLOAD_PERMISSIONS;
    }
    const parsed = JSON.parse(raw);
    const permissions = { ...DEFAULT_UPLOAD_PERMISSIONS };
    for (const category of Object.keys(permissions) as UploadCategory[]) {
      if (typeof parsed?.[category] === 'boolean') permissions[category] = parsed[category];
    }
    return permissions;
  } catch (err) {
    console.warn('Error reading upload permissions from localStorage:', err);
    return DEFAULT_UPLOAD_PERMISSIONS;
  }
}

/**
 * Update a single upload permission and notify subscribers
 */
export function updateUploadPermission(
  category: UploadCategory,
  value: boolean
): UploadPermissions {
  if (typeof window === 'undefined') return DEFAULT_UPLOAD_PERMISSIONS;

  try {
    const current = getUploadPermissions();
    const updated: UploadPermissions = {
      ...current,
      [category]: value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    // Dispatch global event for instant reactive updates in open pages/modals
    window.dispatchEvent(
      new CustomEvent('photogram_permissions_changed', { detail: updated })
    );

    return updated;
  } catch (err) {
    console.error('Failed to update upload permission:', err);
    return DEFAULT_UPLOAD_PERMISSIONS;
  }
}

/**
 * Reset all permissions back to default settings
 */
export function resetUploadPermissions(): UploadPermissions {
  if (typeof window === 'undefined') return DEFAULT_UPLOAD_PERMISSIONS;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_UPLOAD_PERMISSIONS));
    window.dispatchEvent(
      new CustomEvent('photogram_permissions_changed', {
        detail: DEFAULT_UPLOAD_PERMISSIONS,
      })
    );
    return DEFAULT_UPLOAD_PERMISSIONS;
  } catch {
    return DEFAULT_UPLOAD_PERMISSIONS;
  }
}

export function isPhotoFileType(type: string): boolean {
  return /^image\/[a-z0-9.+-]+$/i.test(type) && type.toLowerCase() !== 'image/svg+xml';
}

export function isPhotoUploadCategory(category: unknown): category is UploadCategory {
  return typeof category === 'string' && Object.hasOwn(DEFAULT_UPLOAD_PERMISSIONS, category);
}

export function checkUploadPermission(
  category: UploadCategory,
  file?: File
): { allowed: boolean; reason?: string } {
  if (file && !isPhotoFileType(file.type)) {
    return { allowed: false, reason: 'Only photos can be uploaded.' };
  }
  return getUploadPermissions()[category]
    ? { allowed: true }
    : { allowed: false, reason: 'Photo uploads are disabled for this feature.' };
}
