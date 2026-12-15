import Link from 'next/link';
import { publicPage } from '@/lib/pageMetadata';
import PublicPageSchema from '@/components/layout/PublicPageSchema';
import DailyPhotoChallenge from '@/components/feed/DailyPhotoChallenge';
const title = 'Daily Photo Challenge – Photogram';
const description = 'Join a free daily photo challenge with a new prompt every day. Share an original photo, explore community entries and invite friends.';
export const metadata = publicPage('/daily-photo', title, description);
export default function DailyPhotoPage() {
  return <main className="mx-auto max-w-xl space-y-5 px-5 py-8 pb-24 text-neutral-900 bg-white min-h-dvh">
    <PublicPageSchema path="/daily-photo" title={title} description={description}/>
    <Link href="/" className="text-sm font-semibold text-sky-700">Back to Photogram</Link>
    <h1 className="text-3xl font-bold">One day. One photo.</h1>
    <p className="text-neutral-600">A new reason to pick up your camera every day. Join for free, capture your interpretation of the prompt and share it with the community.</p>
    <DailyPhotoChallenge full/>
    <h2 className="text-lg font-semibold">How to participate</h2>
    <ol className="list-decimal space-y-2 pl-5 text-sm"><li>Sign in or create a free Photogram account.</li><li>Choose Post my photo and add a photo you took. Keep the daily hashtag in the caption.</li><li>Explore entries, leave kind comments and invite a friend.</li></ol>
    <p className="text-sm text-neutral-600">This is a free community activity, not a paid contest. No prizes or guaranteed exposure. Only share photos you have permission to publish. <Link href="/terms" className="text-sky-700 underline">Community rules</Link>.</p>
    <p lang="hi" className="text-sm">हर दिन नया फोटो विषय। अपनी खींची फोटो पोस्ट करो और दोस्तों को भी बुलाओ।</p>
  </main>;
}
