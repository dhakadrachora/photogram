import { safeAuthReturnPath } from './authReturnPath';

const key = 'pg-google-sign-in-return-v1';

export function rememberGoogleReturn(destination: string) {
  try { window.sessionStorage.setItem(key, safeAuthReturnPath(destination)); } catch { /* Home remains the fallback. */ }
}

export function takeGoogleReturn(): string | null {
  try {
    const destination = window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    return destination ? safeAuthReturnPath(destination) : null;
  } catch { return null; }
}

export function clearGoogleReturn() {
  try { window.sessionStorage.removeItem(key); } catch { /* Storage can be disabled. */ }
}
