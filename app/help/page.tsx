import { publicPage } from '@/lib/pageMetadata';
import Link from 'next/link';

export const metadata = publicPage("/help", "Photogram Help: Photos, Saved Posts and Passwords", "Learn how to post a photo, find saved posts, message friends and recover access to your Photogram account.");

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <Link href="/" className="text-teal-400">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Photogram help</h1>
      <section><h2 className="font-semibold">Share a photo</h2>
        <p>Choose Create, select a photo and review the preview before sharing. Use your own images or photos you have permission to share.</p>
      </section>
      <section><h2 className="font-semibold">Find a saved post</h2>
        <p>Tap the bookmark below a photo. Open Saved in your feed and choose Check older posts if you saved it a while ago.</p>
      </section>
      <section><h2 className="font-semibold">Message a friend</h2>
        <p>Search for their username, open their profile and select Message. If their messaging key is missing, ask them to open Photogram first.</p>
      </section>
      <section><h2 className="font-semibold">Are videos accepted?</h2>
        <p>No. Photogram accepts photos up to 2 MB. If your image is too large, resize it or export a smaller JPEG and check that it still looks sharp before uploading.</p>
      </section>
      <section><h2 className="font-semibold">How do I reset my password?</h2>
        <p>Open <Link href="/login?mode=forgot" className="text-teal-300 underline">Forgot password</Link> and enter the email on your account. Follow the newest reset link. If it is expired, request a new link and check your spam folder.</p>
      </section>
      <Link className="block text-teal-400" href="/settings">Account settings</Link>
      <nav className="flex gap-4 text-sm" aria-label="Photogram information">
        <Link href="/privacy" className="text-teal-400 underline">Privacy Policy</Link>
        <Link href="/terms" className="text-teal-400 underline">Community Rules</Link>
      </nav>
    </main>
  );
}
