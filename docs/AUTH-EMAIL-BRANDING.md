# Photogram branded recovery email — production setup pending

The existing resetPasswordForEmail flow uses Supabase Auth. A repository template does not change the hosted sender or email subject.

1. Open the authorized project negjfiphkawgzoyyrqog at https://supabase.com/dashboard/project/negjfiphkawgzoyyrqog/auth/templates and open Reset password / Recovery.
2. Back up the existing subject and body. Set subject to "Reset your Photogram password" and paste the contents of photogram-recovery-email.html in this directory. Keep the Supabase-generated {{ .ConfirmationURL }} unchanged.
3. In https://supabase.com/dashboard/project/negjfiphkawgzoyyrqog/auth/smtp enable a verified production SMTP provider. Set sender name to Photogram and sender address to a verified address on a domain controlled by the owner (e.g. accounts@photogramweb.online, only after provider verification). Configure SPF/DKIM per provider and disable email link tracking. Do not commit SMTP passwords or tokens, and do not enable paid services without owner approval.
4. Verify Auth site URL and approved redirect URLs include the actual recovery route https://photogramweb.online/login?mode=forgot. Preserve existing valid redirects.
5. Test with an authorized test account: request recovery, verify the real sender/subject and link destination, change password, sign out, and sign in with the new password. Confirm invalid/expired links are rejected. Never ask users to share their reset link.
6. If a branded authentication hostname is also needed, that is separate from email branding. Do not claim that the Supabase-generated verification URL uses a custom domain unless actually configured and verified.

Status: prepared in repository, not applied to hosted Auth. Project access denied on 2026-12-15. No SMTP service purchased or configured.
