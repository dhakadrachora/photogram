// Exclude only the two internal smoke-test profiles from discovery.
export const QA_IDS = '(47d08e02-5c33-48ab-9161-5ccd45bb6698,efd62653-d0bb-4fed-a182-27bae9d26e94)';

// AuthContext assigns this format until a member chooses a username.
export const GENERATED_USERNAME_PATTERN = '^user_[a-f0-9]{20}$';
export const DISCOVERABLE_USERNAME_PATTERN = '^[a-z0-9._]{3,30}$';
export const DISPLAY_NAME_PATTERN = '^[[:space:]]*[^[:space:]].*[^[:space:]][[:space:]]*$';
export const PLACEHOLDER_NAME_PATTERN = '^[[:space:]]*photogram[[:space:]]+user[[:space:]]*$';

const generatedUsername = new RegExp(GENERATED_USERNAME_PATTERN,'i');
const discoverableUsername = new RegExp(DISCOVERABLE_USERNAME_PATTERN,'i');

export function isDiscoverableProfile(profile: { username?: string | null; full_name?: string | null }) {
  const username = profile.username ?? '';
  const name = profile.full_name?.trim() ?? '';
  return discoverableUsername.test(username) && !generatedUsername.test(username)
    && name.replace(/\s/g,'').length >= 2 && !/^photogram\s+user$/i.test(name);
}
