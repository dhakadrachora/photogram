import { DISCOVERABLE_USERNAME_PATTERN, DISPLAY_NAME_PATTERN, GENERATED_USERNAME_PATTERN, PLACEHOLDER_NAME_PATTERN, QA_IDS } from './discovery';
import { supabase } from './supabase';

export function suggestedProfiles(viewerId?: string) {
  const query = supabase.from('profiles')
    .select('id, username, full_name, avatar_url, is_verified')
    .not('id', 'in', QA_IDS)
    .filter('username', 'imatch', DISCOVERABLE_USERNAME_PATTERN)
    .not('username', 'imatch', GENERATED_USERNAME_PATTERN)
    .filter('full_name', 'match', DISPLAY_NAME_PATTERN)
    .not('full_name', 'imatch', PLACEHOLDER_NAME_PATTERN)
    .order('created_at', { ascending: false }).order('id', { ascending: true });
  return viewerId ? query.neq('id', viewerId) : query;
}
