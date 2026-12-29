import { NextResponse } from 'next/server';
import { MAX_PHOTO_BYTES, DEFAULT_UPLOAD_PERMISSIONS, isPhotoFileType, isPhotoUploadCategory } from '@/lib/uploadPermissions';

export async function POST(request: Request) {
  try {
    const { category, fileType, size } = await request.json();
    if (typeof fileType !== 'string' || !isPhotoFileType(fileType) || !isPhotoUploadCategory(category) || category !== 'allow_profile_photos') {
      return NextResponse.json({ allowed: false, error: 'Only profile DP uploads are supported.' }, { status: 400 });
    }
    if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_PHOTO_BYTES) {
      return NextResponse.json({ allowed: false, error: 'Photo size must be between 1 byte and 2 MB.' }, { status: 400 });
    }
    return NextResponse.json({ allowed: true, category });
  } catch {
    return NextResponse.json({ allowed: false, error: 'Invalid upload verification request.' }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ status: 'active', maxBytes: MAX_PHOTO_BYTES, policy: 'Profile DP only', defaults: DEFAULT_UPLOAD_PERMISSIONS });
}
