import type { Metadata } from 'next';
import Link from 'next/link';
import { Camera, Share2 } from 'lucide-react';

const challengeUrl = 'https://photogramweb.online/kota-photo';
const shareText = `कोटा-हाड़ौती की एक फोटो, उसकी कहानी तुम्हारी। अपनी खींची हुई फोटो Photogram पर #KotaPhoto के साथ डालो। डाउनलोड नहीं चाहिए। ${challengeUrl}?utm_source=whatsapp&utm_medium=organic_social&utm_campaign=kota_photo`;

export const metadata: Metadata = {
  title: 'कोटा फोटो चैलेंज',
  description: 'कोटा और हाड़ौती की अपनी खींची एक फोटो शेयर करें। Photogram का मुफ़्त फोटो चैलेंज, सीधे ब्राउज़र में।',
  alternates: { canonical: challengeUrl },
  openGraph: {
    title: 'कोटा फोटो चैलेंज | Photogram',
    description: 'अपनी खींची एक फोटो और उसके पीछे की कहानी शेयर करें। डाउनलोड की ज़रूरत नहीं।',
    url: challengeUrl,
    locale: 'hi_IN',
    images: [{ url: '/icon-512.png', alt: 'Photogram' }],
  },
};

export default function KotaPhotoPage() {
  return (
    <main lang="hi" className="mx-auto max-w-3xl px-5 py-12 text-neutral-700 sm:px-10 sm:py-20">
      <Link href="/" className="text-sm font-semibold text-teal-700 hover:underline">← Photogram</Link>
      <div className="mt-8 rounded-3xl border border-teal-200 bg-teal-50 px-6 py-8 sm:p-10">
        <Camera size={30} className="mb-4 text-teal-700" aria-hidden="true" />
        <p className="text-sm font-semibold text-teal-700">कोटा फोटो चैलेंज · #KotaPhoto</p>
        <h1 className="mt-3 text-3xl font-bold leading-snug text-neutral-900 sm:text-5xl">तुम्हारे कैमरे से कोटा कैसा दिखता है?</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed sm:text-lg">चंबल किनारे की सुबह, गाँव की कोई गली या बूंदी की कोई बावड़ी। कोटा और हाड़ौती की अपनी खींची एक फोटो डालो और बताओ कि उसके पीछे क्या कहानी है।</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/login?mode=signup" className="rounded-full bg-teal-300 px-5 py-3 font-semibold text-neutral-950">मुफ़्त अकाउंट बनाओ</Link>
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-teal-700 bg-white px-5 py-3 font-semibold text-teal-800">
            <Share2 size={16} aria-hidden="true" /> WhatsApp पर भेजो
          </a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(challengeUrl + '?utm_source=facebook&utm_medium=organic_social&utm_campaign=kota_photo&utm_content=share_button')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-sky-700 px-5 py-3 font-semibold text-white hover:bg-sky-800">
            <Share2 size={16} aria-hidden="true" /> Facebook पर शेयर करो
          </a>
        </div>
        <p className="mt-4 text-sm">पहले से अकाउंट है? <Link href="/login" className="font-semibold text-teal-800 underline">लॉग इन करो</Link> या <Link href="/" className="font-semibold text-teal-800 underline">फ़ीड खोलो</Link>।</p>
      </div>
      <section className="mt-8 space-y-4 leading-relaxed">
        <h2 className="text-xl font-semibold text-neutral-900">कैसे शामिल हों?</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>फ़ोन के ब्राउज़र में Photogram खोलकर अकाउंट बनाओ। ऐप डाउनलोड करना ज़रूरी नहीं है।</li>
          <li><strong>Create</strong> दबाकर अपनी खींची एक फोटो चुनो।</li>
          <li>कैप्शन में जगह का नाम, एक छोटी कहानी और <strong>#KotaPhoto</strong> लिखो।</li>
        </ol>
        <p className="text-sm text-neutral-600">अपनी फोटो या अनुमति वाली फोटो ही डालो। किसी का निजी पता या फ़ोन नंबर शेयर न करो। <Link href="/terms" className="text-teal-700 underline">कम्युनिटी नियम</Link></p>
      </section>
    </main>
  );
}
