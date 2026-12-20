import Link from 'next/link';
import { memberPage } from '@/lib/pageMetadata';
import DeletionRequestForm from './request-form';

export const dynamic = 'force-dynamic';

export const metadata = memberPage('Request Photogram account deletion', 'How to submit a verified request to delete your Photogram account and associated data.');

export default function DeleteAccountPage() {
  return (
    <article className="mx-auto max-w-xl space-y-6 px-5 py-10 pb-28">
      <Link href="/" className="text-teal-600 underline">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Request account deletion</h1>
      <p>Use this page to request removal of your Photogram account and the account data Photogram controls. The request is reviewed; submitting it does not immediately delete the account or sign you out.</p>
      <p>You can ask to remove your profile and associated posts, activity and stored media. Copies made by other people are outside Photogram’s control. Some records may need to be retained for legal, security or backup purposes.</p>
      {process.env.PHOTOGRAM_ACCOUNT_DELETION_ENABLED === 'true'
        ? <DeletionRequestForm />
        : <p role="status">Online deletion requests aren’t open yet.</p>}
      <p className="text-sm">Can’t access the account? <Link href="/login?mode=forgot" className="text-teal-600 underline">Recover your account</Link> before submitting. Read the <Link href="/privacy" className="text-teal-600 underline">Privacy Policy</Link> for how data is handled.</p>
    </article>
  );
}
