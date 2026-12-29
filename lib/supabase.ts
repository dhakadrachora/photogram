import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://negjfiphkawgzoyyrqog.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_UOnTfOG99X2B57uO8PhjIw_cF3GjVF1';

export const isSupabaseConfigured = (): boolean => {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    !supabaseUrl.includes('placeholder') &&
    supabaseUrl.startsWith('https://')
  );
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Use authorization-code exchange so OAuth tokens never travel in the callback URL.
    flowType: 'pkce',
    detectSessionInUrl: true,
  },
});

export async function googleEnabled(signal: AbortSignal) {
  const result = await fetch(supabaseUrl + '/auth/v1/settings', {
    headers: { apikey: supabaseAnonKey }, signal, cache: 'no-store'
  });
  if (!result.ok) throw new Error('Auth provider settings unavailable');
  return (await result.json()).external?.google === true;
}
