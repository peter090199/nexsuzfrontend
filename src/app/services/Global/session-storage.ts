/** sessionStorage flag: the home page's Earth intro already played (or must not play) in this browser session */
export const INTRO_SEEN_KEY = 'nx.intro.v1';

/**
 * Logout clean-up of sessionStorage (token, role, code...). The landing page that follows a logout never replays the
 * Earth intro: the intro flag is set again after the clear.
 */
export function clearSessionAfterLogout(): void {
  try {
    sessionStorage.clear();
    sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch { /* storage blocked */ }
}
