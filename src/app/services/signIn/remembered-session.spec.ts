import { forgetSession, rememberSession, restoreRememberedSession } from './remembered-session';

describe('remembered-session ("Remember me")', () => {
  const KEY = 'nexsuz_remembered_session';
  afterEach(() => { sessionStorage.clear(); localStorage.removeItem(KEY); localStorage.removeItem('nx_last_activity'); });

  function remember(data: Record<string, string>) { localStorage.setItem(KEY, JSON.stringify(data)); }

  it('puts a valid remembered session back into a new tab', async () => {
    remember({ token: 'tok', role: 'DEF-USERS', code: '5', is_online: 'true' });
    spyOn(window, 'fetch').and.resolveTo(new Response(JSON.stringify({ id: 1, role_code: 'DEF-USERS' }), { status: 200 }));
    await restoreRememberedSession();
    expect(sessionStorage.getItem('token')).toBe('tok');
    expect(sessionStorage.getItem('code')).toBe('5');
    expect(sessionStorage.getItem('role')).toBe('DEF-USERS');
  });

  it('drops a remembered token the server no longer accepts', async () => {
    remember({ token: 'revoked', role: 'DEF-USERS' });
    spyOn(window, 'fetch').and.resolveTo(new Response('{}', { status: 401 }));
    await restoreRememberedSession();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('leaves a tab that is already signed in alone', async () => {
    sessionStorage.setItem('token', 'current');
    remember({ token: 'other' });
    const f = spyOn(window, 'fetch');
    await restoreRememberedSession();
    expect(f).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('token')).toBe('current');
  });

  it('remember / forget', () => {
    sessionStorage.setItem('token', 't'); sessionStorage.setItem('role', 'DEF-ADMIN');
    rememberSession();
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ token: 't', role: 'DEF-ADMIN' });
    forgetSession();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('is not restored after 30 minutes without activity, even with Remember me', async () => {
    remember({ token: 'tok', role: 'DEF-USERS' });
    localStorage.setItem('nx_last_activity', String(Date.now() - 31 * 60 * 1000));
    const f = spyOn(window, 'fetch');
    await restoreRememberedSession();
    expect(f).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('tells the server how long the user has been inactive', async () => {
    remember({ token: 'tok' });
    localStorage.setItem('nx_last_activity', String(Date.now() - 60 * 1000));
    const f = spyOn(window, 'fetch').and.resolveTo(new Response('{"id":1}', { status: 200 }));
    await restoreRememberedSession();
    const headers = (f.calls.mostRecent().args[1] as RequestInit).headers as Record<string, string>;
    expect(Number(headers['X-Nx-Idle'])).toBeGreaterThanOrEqual(60);
  });
});
