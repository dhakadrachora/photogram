import announcements from '@/data/announcements.json';
export const dynamic = 'force-dynamic';
export function GET() {
  const now = Date.now();
  const items = announcements.filter(item => Date.parse(item.publishedAt) <= now)
    .sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 30);
  return Response.json({ items }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
