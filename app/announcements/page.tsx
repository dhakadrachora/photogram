import Link from 'next/link';
import { memberPage } from '@/lib/pageMetadata';
import announcements from '@/data/announcements.json';
export const dynamic = 'force-dynamic';
export const metadata = memberPage('Official announcements', 'Photogram news and member notices.');
export default function AnnouncementsPage() {
  const items = announcements.filter(item => Date.parse(item.publishedAt) <= Date.now()).sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return <main className="mx-auto max-w-xl space-y-4 px-5 py-8 pb-24 text-neutral-900 bg-white min-h-dvh">
    <Link href="/" className="text-sm text-sky-700">Back to Photogram</Link>
    <h1 className="text-2xl font-bold">Official announcements</h1>
    <p className="text-sm text-neutral-600">News, maintenance notices and updates from Photogram. No member can publish a notice here.</p>
    {items.length === 0 && <p>No announcements yet.</p>}
    {items.map(item => <article key={item.id} className="rounded-xl border border-neutral-200 p-4 space-y-2">
      <h2 className="font-semibold">{item.title}</h2>
      <p className="whitespace-pre-wrap text-sm">{item.body}</p>
      <time dateTime={item.publishedAt} className="text-xs text-neutral-500">{new Date(item.publishedAt).toISOString().slice(0,10)}</time>
    </article>)}
  </main>;
}
