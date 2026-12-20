type Contact = { name: string; email: string };

/** Only publish a deliberately configured, monitored and verified contact. */
export function getGrievanceContact(
  env: Partial<Record<'PHOTOGRAM_GRIEVANCE_NAME' | 'PHOTOGRAM_GRIEVANCE_EMAIL' | 'PHOTOGRAM_GRIEVANCE_CONTACT_VERIFIED', string>> = process.env,
): Contact | null {
  if (env.PHOTOGRAM_GRIEVANCE_CONTACT_VERIFIED !== 'true') return null;
  const name = env.PHOTOGRAM_GRIEVANCE_NAME?.trim() ?? '';
  const email = env.PHOTOGRAM_GRIEVANCE_EMAIL?.trim() ?? '';
  if (!name || name.length > 120 || [...name].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  if (email.length > 254 || !/^[A-Z0-9._+-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(email)) return null;
  return { name, email };
}
