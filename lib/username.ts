export function exactUsernameFilter(username: string): ['eq' | 'ilike', string] {
  // PostgREST rewrites asterisks in patterns, so match any legacy asterisk literally.
  if (username.includes('*')) return ['eq', username];
  return ['ilike', username.replace(/[\\%_]/g, '\\$&')];
}
