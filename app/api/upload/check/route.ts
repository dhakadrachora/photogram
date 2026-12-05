import { NextResponse } from 'next/server';
import { DEFAULT_UPLOAD_PERMISSIONS, isPhotoFileType, isPhotoUploadCategory } from '@/lib/uploadPermissions';

export async function POST(request: Request) {
  try {
    const { category, fileType } = await request.json();
    if (typeof fileType !== 'string' || !isPhotoFileType(fileType) || !isPhotoUploadCategory(category)) {
      return NextResponse.json({ allowed: false, error: 'Only photo uploads are supported.' }, { status: 400 });
    }
    return NextResponse.json({ allowed: true, category });
  } catch {
    return NextResponse.json({ allowed: false, error: 'Invalid upload verification request.' }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ status: 'active', policy: 'Photo uploads only', defaults: DEFAULT_UPLOAD_PERMISSIONS });
}
