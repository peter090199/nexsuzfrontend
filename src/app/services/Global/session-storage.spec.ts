import { clearSessionAfterLogout, INTRO_SEEN_KEY } from './session-storage';

describe('clearSessionAfterLogout', () => {
  afterEach(() => sessionStorage.clear());

  it('removes the signed-in session but marks the Earth intro as seen', () => {
    sessionStorage.setItem('token', 'abc');
    sessionStorage.setItem('role', 'DEF-USERS');
    clearSessionAfterLogout();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(sessionStorage.getItem('role')).toBeNull();
    expect(sessionStorage.getItem(INTRO_SEEN_KEY)).toBe('1');
  });

  it('also skips the intro when it never played before signing in', () => {
    expect(sessionStorage.getItem(INTRO_SEEN_KEY)).toBeNull();
    clearSessionAfterLogout();
    expect(sessionStorage.getItem(INTRO_SEEN_KEY)).toBe('1');
  });
});
