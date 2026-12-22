/**
 * "Remember me" on the sign-in page.
 *
 * The app keeps its session in sessionStorage (token, role, code, is_online), which the browser drops when the
 * tab or browser closes. When "Remember me" is checked, the same session values (the Sanctum token, never the
 * password) are also kept in localStorage, and copied back into sessionStorage before Angular starts, so the user
 * is still signed in after a browser restart or in a new tab. Every logout already runs localStorage.clear()
 * (keeping only the remembered email), which also removes this.
 *
 * Saving the password itself is left to the browser's own password manager.
 */
import { _url } from 'src/global-variables';

/** kept in step with IDLE_LIMIT_MS / LAST_ACTIVITY_KEY in inactivity.service.ts (not imported: this runs before Angular) */
const IDLE_LIMIT_MS = 30 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'nx_last_activity';

const KEY = 'nexsuz_remembered_session';
const SESSION_KEYS = ['token', 'role', 'code', 'is_online'] as const;

/** Keep the current sessionStorage session for the next visit ("Remember me" checked). */
export function rememberSession(): void {
  try {
    const data: Record<string, string> = {};
    for (const k of SESSION_KEYS) {
      const v = sessionStorage.getItem(k);
      if (v !== null) { data[k] = v; }
    }
    if (data['token']) { localStorage.setItem(KEY, JSON.stringify(data)); }
  } catch { /* storage unavailable - ignore */ }
}

/** Drop any remembered session ("Remember me" unchecked, or logout). */
export function forgetSession(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

function readRemembered(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : null;
    return data && typeof data.token === 'string' && data.token ? data : null;
  } catch {
    return null;
  }
}

/**
 * Before Angular starts: if this tab has no session but one was remembered, check that its token is still
 * valid (signing in elsewhere revokes older tokens) and copy it into sessionStorage. Resolves either way.
 */
export async function restoreRememberedSession(timeoutMs = 5000): Promise<void> {
  try {
    if (sessionStorage.getItem('token')) { return; }
  } catch {
    return;
  }
  const data = readRemembered();
  if (!data) { return; }

  // Remember me never outlasts the 30-minute inactivity rule: the time the browser was closed counts as inactive
  let idleSeconds: number | null = null;
  try {
    const at = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    if (at > 0) { idleSeconds = Math.floor(Math.max(0, Date.now() - at) / 1000); }
  } catch { /* ignore */ }
  if (idleSeconds !== null && idleSeconds * 1000 >= IDLE_LIMIT_MS) { forgetSession(); return; }

  let role = data['role'];
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch(_url + 'user', {
      headers: {
        Authorization: `Bearer ${data['token']}`, Accept: 'application/json',
        ...(idleSeconds !== null ? { 'X-Nx-Idle': String(idleSeconds) } : {})
      },
      signal: ctrl?.signal,
    });
    if (res.status === 401 || res.status === 403) { forgetSession(); return; }
    if (res.ok) {
      const user = await res.json().catch(() => null);
      // inactive accounts get success:false from the status check: treat like a revoked token
      if (!user || user.success === false) { forgetSession(); return; }
      if (user.role_code) { role = user.role_code; }
    }
  } catch {
    // network trouble / timeout: restore anyway, the app shows its usual errors and the token is checked again on use
  } finally {
    if (timer) { clearTimeout(timer); }
  }

  try {
    for (const k of SESSION_KEYS) {
      const v = k === 'role' ? role : data[k];
      if (v !== undefined && v !== null) { sessionStorage.setItem(k, v); }
    }
  } catch { /* ignore */ }
}
