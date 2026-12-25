import { PublicFaq } from '@/components/layout/PublicFaq';
import Link from 'next/link';

const organization = { '@type': 'Organization', '@id': 'https://photogramweb.online/#organization', name: 'Photogram', url: 'https://photogramweb.online/', logo: 'https://photogramweb.online/icon-512.png' };
const homepage = {
  '@type': 'WebPage',
  '@id': 'https://photogramweb.online/#page',
  isPartOf: { '@id': 'https://photogramweb.online/#website' },
  publisher: { '@id': 'https://photogramweb.online/#organization' },
  name: 'Photogram Web Online | Photo Sharing & Photo Battles',
  url: 'https://photogramweb.online/',
  description: 'A browser-based photo sharing app with profiles, messaging and 1v1 photo battles.',
  author: { '@type': 'Organization', '@id': 'https://photogramweb.online/#organization',
    name: 'Photogram', url: 'https://photogramweb.online/',
    logo: { '@type': 'ImageObject', url: 'https://photogramweb.online/icon-512.png', width: 512, height: 512 } },
  image: 'https://photogramweb.online/app-logo.png',
};

const developerBrand = { '@type': 'Brand', '@id': 'https://photogramweb.online/#developer-brand', name: 'DhakadRaChora' };

export default function PublicHome() {
  return (
    <main className="pg-public-home mx-auto max-w-3xl px-5 py-12 text-neutral-700 sm:px-10 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': [organization, { '@type': 'WebSite', '@id': 'https://photogramweb.online/#website', name: 'Photogram', alternateName: ['Photogram Web Online', 'photogramweb.online'], url: 'https://photogramweb.online/', publisher: { '@id': organization['@id'] } }, homepage, developerBrand] }) }} />
      <div className="mb-4 flex flex-wrap items-center gap-3"><p className="text-sm font-semibold uppercase tracking-widest text-neutral-800">Photogram</p><span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-semibold text-neutral-800"><span aria-hidden="true">🇮🇳</span> Made in India</span></div>
      <nav aria-label="Get started" className="my-5 flex flex-wrap gap-3">
        <Link href="/login?mode=signup" className="pg-public-primary rounded-full bg-neutral-900 px-5 py-3 font-semibold text-white">Sign up</Link>
        <Link href="/login" className="rounded-full border border-neutral-500 px-5 py-3 font-medium text-neutral-900">Log in</Link>
      </nav>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-neutral-900 sm:text-5xl">Photogram Web Online: photo sharing &amp; photo battles</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">Photogram Web Online is the official website of Photogram, a Made in India photo-sharing social app. Create a free web account to share photos, follow friends, send messages and challenge friends in 1v1 photo battles. Unlike Instagram, Photogram focuses on photos rather than Reels or Stories. Use it in a supported browser without an app-store download.</p>
      <section className="mt-5 space-y-2 rounded-xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-semibold text-neutral-900">Photogram at a glance</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="font-medium">Official website</dt><dd><a href="https://photogramweb.online/" className="text-neutral-800 underline">photogramweb.online</a></dd>
          <dt className="font-medium">Made in</dt><dd>India</dd>
          <dt className="font-medium">Type</dt><dd>Independent photo-sharing social web app</dd>
          <dt className="font-medium">Cost</dt><dd>Free standard web account; internet charges may apply</dd>
          <dt className="font-medium">Key features</dt><dd>Photo feed, profiles, following, likes, comments, saved posts and messaging</dd>
          <dt className="font-medium">Photo limit</dt><dd>2 MB per photo</dd><dt className="font-medium">Battle duration</dt><dd>1, 6 or 24 hours after both players agree</dd><dt className="font-medium">Access</dt><dd>Supported mobile or desktop browser; account needed for member features</dd>
        </dl>
        <p>Photogram is separate from Instagram and Meta. It does not import Instagram accounts, followers or posts.</p>
      </section>
      <p className="mt-4 text-sm"><Link href="/invite" className="font-semibold text-neutral-800 underline">Invite a friend to Photogram</Link> · <Link href="/battle" className="font-semibold text-neutral-800 underline">Play photo battles with friends</Link></p>
      <section className="mt-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-5"><h2 className="font-bold text-neutral-900">Try a photo challenge with a friend</h2><p className="mt-2 text-sm">Pick a portrait theme, prepare a message to invite a friend, and start a timed 1v1 contest together.</p><Link href="/photo-challenge-ideas" className="mt-3 inline-block font-semibold text-neutral-900 underline">8 photo challenge ideas &amp; invitation maker →</Link></section>
      <aside lang="hi" className="mt-8 rounded-2xl border border-neutral-200 bg-neutral-50 px-5 py-4">
        <p className="font-semibold text-neutral-900">कोटा–हाड़ौती की एक फोटो, उसकी कहानी तुम्हारी।</p>
        <Link href="/kota-photo" className="mt-2 inline-block font-semibold text-neutral-800 underline underline-offset-4">कोटा फोटो चैलेंज में शामिल हो →</Link>
      </aside>
      <section className="mt-12 space-y-5 border-t border-neutral-200 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-neutral-900">What can you do on Photogram?</h2>
        <p><strong className="text-neutral-900">Share a photo or a carousel.</strong> Use Post to select an image and preview it before posting. Add a caption that explains what people are seeing. Use photos you took or have permission to share.</p>
        <p><strong className="text-neutral-900">Find the people you came for.</strong> Search for a username after signing in, or open Explore to discover accounts. Follow someone to bring their photos into the Following tab. Bookmark a post to find it again in Saved.</p>
        <p><strong className="text-neutral-900">Send a direct message.</strong> Search for a friend and open their profile to start a direct conversation. World Chat is different: it is shared with other signed-in members. Do not post private information in World Chat.</p>
      <h3 className="font-semibold text-neutral-900">How do Friend Battles work?</h3><p>Invite a mutual friend to a 1v1 Battle. Once both players agree, signed-in members can see the match. Eligible members have one vote and can change it before the round closes. <Link href="/battle" className="font-semibold text-neutral-800 underline">Explore Friend Battles</Link>. Read the <Link href="/help#battles" className="text-neutral-800 underline">Battle guide</Link> before joining.</p></section>
      <section className="mt-10 space-y-4 border-t border-neutral-200 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-neutral-900">Do you need to download anything?</h2>
        <p>No. Open Photogram in your browser and sign in to use the feed, profiles and messages. If your browser offers Install or Add to Home Screen, you can use it to make the web app easier to open. That is not a Play Store download.</p>
        <h2 className="pt-2 text-2xl font-semibold text-neutral-900">What if you cannot get into your account?</h2>
        <p>Use <Link className="text-neutral-800 underline" href="/login?mode=forgot">Forgot password</Link> with the email on your account. If you already requested a link, check spam, and use the most recent email you received. Our <Link className="text-neutral-800 underline" href="/help">help guide</Link> also explains how to post, save photos and use messages.</p>
      </section>
      <section className="mt-10 space-y-4 border-t border-neutral-200 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-neutral-900">Looking for an alternative to Instagram?</h2>
        <p>Photogram is an independent service, not Instagram or a Meta product. It is intended for people who prefer a photo-first experience, with profiles, likes, comments, saved posts and direct messages. You will need a separate Photogram account; your Instagram followers, messages and posts are not imported automatically.</p>
        <p><Link href="/instagram-alternative" className="font-semibold text-neutral-800 underline underline-offset-4">Compare Photogram with Instagram and see how to get started</Link>.</p>
        <div lang="hi" className="rounded-xl border border-neutral-200 p-4">
          <h3 className="font-semibold text-neutral-900">Instagram जैसा फोटो शेयरिंग ऐप खोज रहे हैं?</h3>
          <p className="mt-2">Photogram एक अलग सोशल मीडिया प्लेटफॉर्म है। इस पर अपना अकाउंट बनाकर फोटो पोस्ट करें, दोस्तों को फॉलो करें और मैसेज भेजें। इसे ब्राउज़र में इस्तेमाल कर सकते हैं। Instagram का अकाउंट यहाँ अपने आप नहीं जुड़ता।</p>
        </div>
      </section>
      <section className="mt-8 space-y-3 border-t border-neutral-200 pt-6"><h2 className="text-xl font-semibold text-neutral-900">Photo sharing without a video feed</h2><p>Photogram accepts photos up to 2 MB. World Chat is designed for messages that expire after 24 hours; direct messages are separate. Open the website for free, create your own account and start following people you know.</p></section>
      <footer className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-neutral-200 pt-6 text-sm">
        <Link className="text-neutral-800 underline" href="/about">About Photogram</Link>
        <Link className="text-neutral-800 underline" href="/help">Help</Link>
        <Link className="text-neutral-800 underline" href="/privacy">Privacy Policy</Link>
        <Link className="text-neutral-800 underline" href="/terms">Community Rules</Link><Link className="text-neutral-800 underline" href="/report">Contact &amp; report</Link>
      </footer>
      <PublicFaq items={[{"question":"Do I need a separate account?","answer":"Yes. Create a Photogram account using your own email or available sign-in options. Instagram accounts and followers are not imported."},{"question":"What is the photo upload limit?","answer":"Photogram accepts photos up to 2 MB. Resize a larger photo before uploading."}]} />
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-neutral-800" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link></nav>
    </main>
  );
}
