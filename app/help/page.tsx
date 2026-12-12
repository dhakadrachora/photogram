import Link from 'next/link';

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <Link href="/" className="text-teal-400">Back to feed</Link>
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
      <section><h2 className="font-semibold">Report a post or account</h2>
        <p>Open a photo’s menu and select Report post, or select Report account on the person’s profile. Choose a reason and submit. A report has been received only if you see a confirmation.</p>
      </section>
      <section><h2 className="font-semibold">Manage blocked accounts</h2>
        <p>Use Block account on a user’s profile or on a post’s menu. Open Account Privacy in Settings to unblock an account.</p>
      </section>
      <Link className="block text-teal-400" href="/settings">Account settings</Link>
      <nav className="flex gap-4 text-sm" aria-label="Photogram information">
        <Link href="/privacy" className="text-teal-400 underline">Privacy Policy</Link>
        <Link href="/terms" className="text-teal-400 underline">Community Rules</Link>
      </nav>
    </main>
  );
}
