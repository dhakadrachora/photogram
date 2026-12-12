import { supabase } from '@/lib/supabase';

export const REPORT_REASONS = {
  sexual_content: 'Sexual content or exploitation',
  violence: 'Violence or threats',
  harassment: 'Harassment or hate',
  copyright: 'Copyright infringement',
  spam: 'Spam, scam or impersonation',
  other: 'Other community rule violation',
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
export type ReportTarget = { type: 'post' | 'user'; id: string };
export type ModerationDecision = 'hide_post' | 'dismiss';

export type ModerationReport = {
  id: string;
  target_type: ReportTarget['type'];
  target_id: string;
  reason: string;
  state: string;
  created_at: string;
  target_label: string | null;
  target_excerpt?: string | null;
  target_username?: string | null;
  target_media_url?: string | null;
};

export function getReportReason(label: string) {
  return Object.hasOwn(REPORT_REASONS, label)
    ? REPORT_REASONS[label as ReportReason] : 'Unknown reason';
}

export async function submitReport(target: ReportTarget, reason: ReportReason) {
  const { error } = target.type === 'post'
    ? await supabase.rpc('report_post', { p_post_id: target.id, p_reason: reason })
    : await supabase.rpc('report_user', { p_user_id: target.id, p_reason: reason });
  if (error) throw error;
}

export async function readUserBlock(id: string) {
  const { data, error } = await supabase.rpc('is_user_blocked', { p_user_id: id });
  if (error || typeof data !== 'boolean') throw new Error('Block status unavailable');
  return data;
}

export async function updateUserBlock(id: string, blocked: boolean) {
  const { error } = await supabase.rpc('set_user_block', { p_user_id: id, p_blocked: blocked });
  if (error) throw error;
}

export async function listBlockedUsers(): Promise<{ id: string; username: string }[]> {
  const { data, error } = await supabase.rpc('list_blocked_users');
  if (error || !Array.isArray(data)) throw new Error('Blocked users unavailable');
  return data;
}

export async function canModerate() {
  const { data, error } = await supabase.rpc('can_moderate');
  return !error && data === true;
}

export async function getModerationReports(): Promise<ModerationReport[]> {
  const { data, error } = await supabase.rpc('moderation_list_reports');
  if (error || !Array.isArray(data)) throw new Error('Moderation queue unavailable');
  return data;
}

export async function resolveModerationReport(id: string, decision: ModerationDecision) {
  const { error } = await supabase.rpc('moderation_resolve_report', { p_report_id: id, p_decision: decision });
  if (error) throw error;
}

export function safeModerationPhoto(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    if (url.hostname !== 'res.cloudinary.com' && !url.hostname.endsWith('.supabase.co')) return null;
    return url.href;
  } catch {
    return null;
  }
}
