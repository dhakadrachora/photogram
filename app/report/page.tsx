import type { Metadata } from 'next';
import Link from 'next/link';
import { getGrievanceContact } from '@/lib/grievanceContact';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Report a safety or privacy concern',
  description: 'How to report a post, profile, or privacy concern on Photogram, including when you cannot sign in.',
  robots: { index: false, follow: true },
};

export default function ReportPage() {
  const contact = getGrievanceContact();
  return (
    <main lang="en" className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <Link href="/" className="text-sky-700 underline">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Report a safety or privacy concern</h1>
      <p>Report harassment, impersonation, privacy violations, copyright infringement, scams or other content that breaks the <Link href="/terms" className="text-sky-700 underline">community rules</Link>.</p>
      <section aria-labelledby="contact" className="space-y-2 rounded-2xl border border-neutral-200 p-4">
        <h2 id="contact" className="text-lg font-semibold">Grievance contact</h2>
        {contact ? (
          <>
            <p>Grievance Officer: {contact.name}</p>
            <p>You can email this address without a Photogram account: <a className="break-all text-sky-700 underline" href={`mailto:${contact.email}?subject=Photogram%20grievance`}>{contact.email}</a>.</p>
            <p>Include the relevant Photogram link or username and a short description of the concern. If time-sensitive, say why in the email subject. Do not attach illegal or intimate images, send passwords or verification codes, or include unrelated personal information.</p>
          </>
        ) : (
          <p>The public grievance contact is not yet available. If you can sign in, you can still use the in-app reporting options below.</p>
        )}
      </section>
      <section aria-labelledby="in-app" className="space-y-2">
        <h2 id="in-app" className="text-lg font-semibold">Report from within the app</h2>
        <p>Open the menu on the post or profile and select Report. On a profile you can also block the account. If someone makes an immediate threat, contact your local emergency services rather than waiting for an app response.</p>
      </section>
      <p lang="hi">किसी पोस्ट या प्रोफ़ाइल की शिकायत करने के लिए उसका लिंक और समस्या का छोटा विवरण दें। पासवर्ड, OTP या निजी फोटो न भेजें।</p>
      <nav aria-label="More information" className="flex flex-wrap gap-4 text-sm">
        <Link href="/help#safety" className="text-sky-700 underline">Safety guide</Link>
        <Link href="/privacy" className="text-sky-700 underline">Privacy policy</Link>
      </nav>
    </main>
  );
}
