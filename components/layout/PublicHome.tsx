import Link from 'next/link';

const organization = { '@type': 'Organization', '@id': 'https://photogramweb.online/#organization', name: 'Photogram', url: 'https://photogramweb.online/', logo: 'https://photogramweb.online/icon-512.png' };
const application = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Photogram',
  url: 'https://photogramweb.online/',
  description: 'A browser-based photo sharing app with feeds, profiles and direct messaging.',
  applicationCategory: 'SocialNetworkingApplication',
  operatingSystem: 'Web browser',
  author: { '@type': 'Organization', '@id': 'https://photogramweb.online/#organization',
    name: 'Photogram', url: 'https://photogramweb.online/',
    logo: { '@type': 'ImageObject', url: 'https://photogramweb.online/icon-512.png', width: 512, height: 512 } },
  image: 'https://photogramweb.online/app-logo.png',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export default function PublicHome() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 text-neutral-200 sm:px-10 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': [organization, { '@type': 'WebSite', '@id': 'https://photogramweb.online/#website', name: 'Photogram', url: 'https://photogramweb.online/', publisher: { '@id': organization['@id'] } }, application] }) }} />
      <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-teal-300">Photogram</p>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">Photogram: a photo-sharing social app</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">Photogram is a photo-sharing app you can use in your browser. Post a picture, follow people you know, and pick up a conversation in direct messages. It is built around photos, not a feed of reels or videos. If you want an independent alternative to Instagram that works in a browser, Photogram is another way to share everyday pictures and stay in touch.</p>
      <nav aria-label="Get started" className="mt-7 flex flex-wrap gap-3">
        <Link href="/login?mode=signup" className="rounded-full bg-teal-300 px-5 py-3 font-semibold text-neutral-950">Create an account</Link>
        <Link href="/login" className="rounded-full border border-neutral-500 px-5 py-3 font-medium text-white">Log in</Link>
      </nav>
      <aside lang="hi" className="mt-8 rounded-2xl border border-teal-800 bg-teal-950/50 px-5 py-4">
        <p className="font-semibold text-white">कोटा–हाड़ौती की एक फोटो, उसकी कहानी तुम्हारी।</p>
        <Link href="/kota-photo" className="mt-2 inline-block font-semibold text-teal-300 underline underline-offset-4">कोटा फोटो चैलेंज में शामिल हो →</Link>
      </aside>
      <section className="mt-12 space-y-5 border-t border-neutral-800 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-white">What can you do on Photogram?</h2>
        <p><strong className="text-white">Share a photo or a carousel.</strong> Use Create to select an image and preview it before posting. Add a caption that explains what people are seeing. Use photos you took or have permission to share.</p>
        <p><strong className="text-white">Find the people you came for.</strong> Search for a username after signing in, or open Explore to discover accounts. Follow someone to bring their photos into the Following tab. Bookmark a post to find it again in Saved.</p>
        <p><strong className="text-white">Send a private message.</strong> Search for a friend and open their profile to start a direct conversation. World Chat is different: it is shared with other signed-in members. Do not post private information in World Chat.</p>
      </section>
      <section className="mt-10 space-y-4 border-t border-neutral-800 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-white">Do you need to download anything?</h2>
        <p>No. Open Photogram in your browser and sign in to use the feed, profiles and messages. If your browser offers Install or Add to Home Screen, you can use it to make the web app easier to open. That is not a Play Store download.</p>
        <h2 className="pt-2 text-2xl font-semibold text-white">What if you cannot get into your account?</h2>
        <p>Use <Link className="text-teal-300 underline" href="/login?mode=forgot">Forgot password</Link> with the email on your account. If you already requested a link, check spam, and use the most recent email you received. Our <Link className="text-teal-300 underline" href="/help">help guide</Link> also explains how to post, save photos and use messages.</p>
      </section>
      <section className="mt-10 space-y-4 border-t border-neutral-200 pt-8 leading-relaxed">
        <h2 className="text-2xl font-semibold text-neutral-900">Looking for an alternative to Instagram?</h2>
        <p>Photogram is an independent service, not Instagram or a Meta product. It is intended for people who prefer a photo-first experience, with profiles, likes, comments, saved posts and direct messages. You will need a separate Photogram account; your Instagram followers, messages and posts are not imported automatically.</p>
        <p><Link href="/instagram-alternative" className="font-semibold text-sky-700 underline underline-offset-4">Compare Photogram with Instagram and see how to get started</Link>.</p>
        <div lang="hi" className="rounded-xl border border-neutral-200 p-4">
          <h3 className="font-semibold text-neutral-900">Instagram जैसा फोटो शेयरिंग ऐप खोज रहे हैं?</h3>
          <p className="mt-2">Photogram एक अलग सोशल मीडिया प्लेटफॉर्म है। इस पर अपना अकाउंट बनाकर फोटो पोस्ट करें, दोस्तों को फॉलो करें और मैसेज भेजें। इसे ब्राउज़र में इस्तेमाल कर सकते हैं। Instagram का अकाउंट यहाँ अपने आप नहीं जुड़ता।</p>
        </div>
      </section>
      <footer className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-neutral-800 pt-6 text-sm">
        <Link className="text-teal-300 underline" href="/about">About Photogram</Link>
        <Link className="text-teal-300 underline" href="/help">Help</Link>
        <Link className="text-teal-300 underline" href="/privacy">Privacy Policy</Link>
        <Link className="text-teal-300 underline" href="/terms">Community Rules</Link>
      </footer>
    </main>
  );
}
