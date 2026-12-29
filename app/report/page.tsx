import type { Metadata } from 'next';
import Link from 'next/link';
import { getGrievanceContact } from '@/lib/grievanceContact';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Report a safety or privacy concern',
  description: 'How to report a profile, Battle, or privacy concern or request deletion of your Photogram account, even when you cannot sign in.',
  alternates: { canonical: null },
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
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
      <section id="account-deletion" aria-labelledby="account-deletion-title" className="scroll-mt-8 space-y-3 rounded-2xl border border-neutral-200 p-4">
        <h2 id="account-deletion-title" className="text-lg font-semibold">Request account deletion</h2>
        {contact ? (
          <>
            <p>You can request deletion of your Photogram account and associated personal data from this page without signing in.</p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>Email the Photogram grievance team from the email address associated with your account. Include your Photogram username.</li>
              <li>The team will verify that you own the account before acting. Never send passwords, one-time codes or reset links.</li>
              <li>The team will review your request, explain any data that must be retained and confirm when the deletion process is completed.</li>
            </ol>
            <a href={`mailto:${contact.email}?subject=Photogram%20account%20deletion%20request`} className="inline-flex min-h-11 items-center rounded-xl bg-neutral-900 px-4 py-2.5 font-medium text-white hover:bg-neutral-700">Email account deletion request</a>
            <p className="text-sm text-neutral-700">Sending the email requests deletion; it does not delete your account automatically. Copies already saved by other people may remain outside Photogram.</p>
            <p lang="hi" className="text-sm">अकाउंट हटवाने के लिए अपने अकाउंट से जुड़े ईमेल से अनुरोध भेजें। पासवर्ड या OTP न भेजें। टीम आपकी पहचान की पुष्टि करने के बाद अनुरोध पर कार्रवाई करेगी।</p>
          </>
        ) : (
          <p role="status">The public support mailbox is not configured yet. Account deletion requests cannot be submitted through this page at present.</p>
        )}
      </section>
      <section aria-labelledby="in-app" className="space-y-2">
        <h2 id="in-app" className="text-lg font-semibold">Report from within the app</h2>
        <p>Open the menu on a profile and select Report. Use the contact page for concerns about a Battle. On a profile you can also block the account. If someone makes an immediate threat, contact your local emergency services rather than waiting for an app response.</p>
      </section>
      <p lang="hi">किसी बैटल या प्रोफ़ाइल की शिकायत करने के लिए उसका लिंक और समस्या का छोटा विवरण दें। पासवर्ड, OTP या निजी फोटो न भेजें।</p>
      <nav aria-label="More information" className="flex flex-wrap gap-4 text-sm">
        <Link href="/help#safety" className="text-sky-700 underline">Safety guide</Link>
        <Link href="/privacy" className="text-sky-700 underline">Privacy policy</Link>
      </nav>
    </main>
  );
}
