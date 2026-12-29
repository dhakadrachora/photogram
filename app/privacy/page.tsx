import PublicPageSchema from '@/components/layout/PublicPageSchema';
import { publicPage } from '@/lib/pageMetadata';
import Link from 'next/link';

const title = "Privacy Policy and Account Data";
const description = "What information Photogram uses, what other people can see, and how to manage your account.";

export const metadata = publicPage('/privacy', title, description);

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-10 pb-28">
      <PublicPageSchema path="/privacy" title={title} description={description} type="WebPage" />
      <Link href="/" className="text-sky-700 hover:underline">Back to Photogram</Link>
      <h1 className="text-3xl font-semibold">Photogram Privacy Policy</h1><p className="text-sm text-neutral-600">Updated 24 December 2026</p>
      <p>This policy describes the Photogram profile-photo Battle service at photogramweb.online. The same policy applies when you install the Photogram web app.</p>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Account and activity</h2>
        <p>We use your email address to sign you in, verify your account, and help you recover access. We store your profile information and the content and activity you submit, including your profile photo, follows, votes and messages, to provide those features. Historical post, caption, like, comment and saved-post records from previous versions may be retained for account management and safety, but those features are no longer available. Google handles sign-in and shares the account information needed to authenticate you.</p>
        <p>When you follow someone, the recipient can see your username, profile photo and the time of the activity in Notifications. We store read status to show the unread count. Undoing a follow may leave a record of the earlier activity.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">What can other people see?</h2>
        <p>Your profile and media can be visible to other people, depending on the feature and your account settings. World Chat is visible to signed-in members; it is not a private conversation. World Chat messages are designed to expire from the chat after 24 hours. This does not remove direct messages or copies other people have saved.</p>
        <p>Friend Battles: before an invitation is accepted, only participants can see it. After both players consent, their names and profile photos can be visible to signed-in members. For new Battles, scores are shown after you vote or after voting closes. The Battle Leaderboard shows the profile and result of public Battle winners who win by a margin of at least 100 valid votes. Other finished Battles may remain available in Past to authorized members. Battle comments are no longer available. Voting activity may also earn a badge shown on your profile. Contact verification is used for eligibility; email addresses and phone numbers are not shown on the Battle. Battle cards link to each participant’s member profile. A shared Battle link or generic social preview does not make private matches or member profiles accessible to signed-out visitors; recipients must sign in and have permission to view the match.</p>
        <p>Optional public sharing is separate from ordinary members-only content. If you publish a creator page, only your deliberately entered public alias and creative note appear. A completed Battle score card requires both participants to separately consent; it displays only anonymous side labels and final vote totals, never account names or photos. These public links may appear in search results or social previews. Either participant can withdraw the Battle card; creator pages can be removed in Settings. Photogram disables the link and its sitemap entry when withdrawn, but Google, other services and downloaded copies may take time to disappear. Do not include private details or another person’s information.</p>
        <p>A member Battle link contains a match identifier. Opening it requires sign-in and access to the match. Members can tap a participant’s photo to open their profile. A generic invitation poster omits names, scores and photos. If you share a winner card, it includes your displayed name and the final score. Recipients may save or forward it.</p>
        <p>If an eligible Battle winner requests a Battle prize, Photogram stores the Battle identifier, winner account, verified result totals, prize tier, submitted Instagram Reel link (with tracking parameters stripped), request time and delivery status. The winner and authorized Photogram owner can see the request information. Delivery is recorded by the owner after the gift is actually provided.</p>
        <p>New direct-message text can be encrypted on your device. New private photo attachments use authenticated storage access tied to the conversation participants; photos are not end-to-end encrypted. Older message formats and attachments may use different protection, including links that can be shared. Clearing device storage can prevent you from reading some encrypted messages. Do not share sensitive files or credentials in messages.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Service providers and device storage</h2>
        <p>For new email sign-ups, Photogram records the policy version and the time of agreement supplied by the app. This record is account metadata, not a security permission.</p>
        <p>Photogram uses service providers to deliver the website, authenticate accounts, store data and deliver images. This includes Supabase for authentication and application data, Vercel for web hosting, and Cloudinary or Supabase Storage for image delivery. Your browser may store session data, device messaging keys, preferences and cached app files.</p>
        <p>We use Vercel Web Analytics to understand overall traffic and page usage. It measures visits without analytics cookies, using anonymized visitor data. Photogram limits pageview URLs to app sections and removes query strings, fragments, profile usernames and other identifiers; password recovery pages are excluded. We do not send message content or account details as analytics events. Learn more in <a className="text-sky-700 underline" href="https://vercel.com/docs/analytics/privacy-policy">Vercel’s analytics privacy information</a>.</p>
      </section>

      <section id="advertising" className="space-y-2">
        <h2 className="text-xl font-semibold">Advertising and cookies</h2>
        <p>Photogram may display advertising on eligible content pages after an advertising provider approves the site. We plan to use Google AdSense on the web. When Google ads are enabled, Google and participating third-party advertising vendors may use cookies, web beacons, IP addresses and other identifiers to deliver and measure ads, prevent fraud and, where permitted, personalize ads based on visits to this site and other websites.</p>
        <p>Learn how Google handles information from sites that use its services in <a className="text-sky-700 underline" href="https://policies.google.com/technologies/partner-sites">Google’s partner-site privacy information</a>. You can manage personalized Google advertising in <a className="text-sky-700 underline" href="https://myadcenter.google.com/">My Ad Center</a> and learn about participating advertising companies’ choices at <a className="text-sky-700 underline" href="https://optout.aboutads.info/">YourAdChoices</a>. Browser settings can also limit cookies and storage; blocking essential storage may affect sign-in and messaging.</p>
        <p>Where applicable, advertising consent choices must be offered before advertising uses data that requires consent. Essential account and security storage is separate from advertising preferences. For a privacy question or concern, use our <Link href="/report" className="text-sky-700 underline">contact and reporting page</Link>.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Announcement alerts</h2>
        <p>Optional device notifications require your browser permission. Photogram checks for official announcements while the app is open and stores the last viewed and notified notice identifiers on your device. You can revoke notification permission in browser or device settings.</p>
        <p>If you separately enable background alerts, Photogram stores a device subscription endpoint and encryption keys to deliver official notices through your browser provider. Disable the subscription in Photogram to remove it, or turn off notifications in browser or device settings to stop them. On a shared device, disable background alerts before signing out.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Storage and retention</h2>
        <p>Account, profile and activity records support the service. Removing a post changes what appears on Photogram. Media stored by a delivery provider, backup copies and content copied by other users can have different retention periods.</p>
        <p>Signing out ends access in the current browser session. Clearing local browser storage may remove your device’s messaging keys.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">How can you manage your information?</h2>
        <p>You can update your profile in <Link href="/settings" className="text-sky-700 underline">Settings</Link> and replace your profile photo. Contact us through the report page for old media removal or data access requests. Previously shared file links and copies may remain available.</p>
        <p>To ask Photogram to delete your account and associated personal data, use the <Link href="/report#account-deletion" className="text-sky-700 underline">account deletion request</Link> page, even if you cannot sign in. Deletion requests are reviewed by the team after ownership verification. The team will explain any retention required for security or legal reasons; copies other people have saved outside Photogram may remain.</p>
        <p>Use <Link href="/report" className="text-sky-700 underline">Report a concern</Link> for a safety or privacy complaint.</p>
        <p>See <Link href="/help" className="text-sky-700 underline">Photogram Help</Link> for available account controls, and the <Link href="/terms" className="text-sky-700 underline">Community Rules</Link> for what can be shared.</p>
      </section>
      <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-200 pt-5 text-sm text-sky-700" aria-label="Photogram information"><Link href="/">Home</Link><Link href="/about">About</Link><Link href="/instagram-alternative">Instagram alternative</Link><Link href="/help">Help</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Community rules</Link><Link href="/report">Contact &amp; report</Link></nav>
    </main>
  );
}
