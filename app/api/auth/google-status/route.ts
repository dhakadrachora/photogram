import { NextResponse } from 'next/server';
import { googleEnabled } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// Expose only the public provider availability flag, never credentials or tokens.
export async function GET() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const enabled = await googleEnabled(controller.signal);
    return NextResponse.json({ enabled }, {headers: {'Cache-Control':'no-store'}});
  } catch {
    return NextResponse.json({ enabled: false }, {status:503, headers:{'Cache-Control':'no-store'}});
  } finally {
    clearTimeout(timer);
  }
}
