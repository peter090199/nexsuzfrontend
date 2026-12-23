import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { HTTP_INTERCEPTORS, HttpClient, HttpHeaders } from '@angular/common/http';
import { _url } from 'src/global-variables';

import { IDLE_LIMIT_MS, IDLE_WARNING_MS, InactivityService, LAST_ACTIVITY_KEY } from './inactivity.service';
import { SessionActivityInterceptor } from './Global/session-activity.interceptor';

describe('InactivityService (30-minute inactivity logout)', () => {
  let service: InactivityService;
  let http: HttpTestingController;
  let dialog: MatDialog;
  let navigate: jasmine.Spy;
  const T0 = new Date(2026, 11, 22, 9, 0, 0).getTime();

  function setIdle(ms: number) { localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now() - ms)); }
  function tick() { (service as any).tick(); }

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(T0));
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      providers: [{ provide: HTTP_INTERCEPTORS, useClass: SessionActivityInterceptor, multi: true }]
    });
    service = TestBed.inject(InactivityService);
    http = TestBed.inject(HttpTestingController);
    dialog = TestBed.inject(MatDialog);
    navigate = spyOn<any>(service, 'navigateToSignIn');
    sessionStorage.setItem('token', 'tok');
  });

  afterEach(() => {
    service.stop();
    dialog.closeAll();
    jasmine.clock().uninstall();
    sessionStorage.clear();
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    localStorage.removeItem('nx_idle_logout');
    localStorage.removeItem('nexsuz_remembered_session');
  });

  it('keeps an active user signed in', () => {
    setIdle(0);
    service.start();
    for (let m = 0; m < 40; m++) {        // 40 minutes, with activity every minute
      jasmine.clock().tick(60_000);
      document.dispatchEvent(new Event('mousemove'));
      tick();
    }
    expect(navigate).not.toHaveBeenCalled();
    expect(dialog.openDialogs.length).toBe(0);
  });

  it('shows one warning at 25 minutes, and activity behind it does not extend the session', () => {
    setIdle(IDLE_WARNING_MS);
    service.start();
    tick(); tick();
    expect(dialog.openDialogs.length).toBe(1);
    document.dispatchEvent(new Event('mousemove'));
    document.dispatchEvent(new KeyboardEvent('keydown'));
    expect(Date.now() - Number(localStorage.getItem(LAST_ACTIVITY_KEY))).toBeGreaterThanOrEqual(IDLE_WARNING_MS);
  });

  it('Stay Logged In checks the session with the server, then restarts the clock', async () => {
    setIdle(IDLE_WARNING_MS + 60_000);
    service.start();
    const done = service.staySignedIn();
    const req = http.expectOne(_url + 'user');
    expect(req.request.headers.get('X-Nx-Idle')).toBe(String((IDLE_WARNING_MS + 60_000) / 1000));
    req.flush({ id: 1 });
    expect(await done).toBeTrue();
    expect(Number(localStorage.getItem(LAST_ACTIVITY_KEY))).toBe(Date.now());
  });

  it('logs out on the server and goes to sign-in after 30 minutes, Remember me included', () => {
    localStorage.setItem('nexsuz_remembered_session', JSON.stringify({ token: 'tok' }));
    setIdle(IDLE_WARNING_MS);
    service.start();
    jasmine.clock().tick(5 * 60_000);
    tick();
    const req = http.expectOne(_url + 'logout');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok');
    req.flush({ success: true });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('nexsuz_remembered_session')).toBeNull();
  });

  it('a tab reopened after more than 30 minutes logs out straight away (phone locked, tab throttled)', () => {
    setIdle(IDLE_LIMIT_MS + 10 * 60_000);
    service.start();
    http.expectOne(_url + 'logout').flush({});
    expect(navigate).toHaveBeenCalled();
  });

  it('Log Out in the warning logs out immediately', () => {
    setIdle(IDLE_WARNING_MS);
    service.start();
    tick();
    dialog.openDialogs[0].componentInstance.logout();
    http.expectOne(_url + 'logout').flush({});
    expect(navigate).toHaveBeenCalled();
  });

  it('another tab that already logged out: no second logout request', () => {
    setIdle(IDLE_LIMIT_MS);
    localStorage.setItem('nx_idle_logout', String(Date.now() - 500));
    service.start();
    http.expectNone(_url + 'logout');
    expect(navigate).toHaveBeenCalled();
  });

  it('activity in another tab closes the warning here', () => {
    setIdle(IDLE_WARNING_MS);
    service.start();
    tick();
    expect(dialog.openDialogs.length).toBe(1);
    setIdle(0);                                   // what the other tab wrote
    (service as any).storageChanged(new StorageEvent('storage', { key: LAST_ACTIVITY_KEY, newValue: String(Date.now()) }));
    expect((service as any).dialogRef).toBeNull();
  });

  it('logout in another tab signs this tab out without its own request', () => {
    setIdle(0);
    service.start();
    (service as any).storageChanged(new StorageEvent('storage', { key: 'nx_idle_logout', newValue: '1' }));
    http.expectNone(_url + 'logout');
    expect(navigate).toHaveBeenCalled();
  });

  it('an API call refused as Unauthenticated ends the session; polling does not count as activity', () => {
    setIdle(10 * 60_000);
    service.start();
    const before = localStorage.getItem(LAST_ACTIVITY_KEY);
    TestBed.inject(HttpClient).get(_url + 'notifications', { headers: new HttpHeaders({ Authorization: 'Bearer tok' }) })
      .subscribe({ error: () => { } });
    const req = http.expectOne(_url + 'notifications');
    expect(req.request.headers.get('X-Nx-Idle')).toBe('600');
    expect(localStorage.getItem(LAST_ACTIVITY_KEY)).toBe(before);
    req.flush({ success: false, message: 'Unauthenticated. Sign in and send your access token.' }, { status: 401, statusText: 'Unauthorized' });
    http.expectNone(_url + 'logout');
    expect(navigate).toHaveBeenCalled();
  });

  it('waking up after 30 minutes: a mouse move that comes before the timer logs out instead of extending', () => {
    setIdle(0);
    service.start();
    setIdle(IDLE_LIMIT_MS + 60_000);              // the computer slept: no timer ran
    document.dispatchEvent(new Event('mousemove'));
    http.expectOne(_url + 'logout').flush({});
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('waking up after 25 minutes: a mouse move shows the warning instead of extending', () => {
    setIdle(0);
    service.start();
    setIdle(IDLE_WARNING_MS + 60_000);
    document.dispatchEvent(new Event('mousemove'));
    expect(dialog.openDialogs.length).toBe(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a new sign-in starts a fresh clock', () => {
    sessionStorage.clear();
    setIdle(IDLE_LIMIT_MS * 3);                   // left over from an old visit
    service.start();
    sessionStorage.setItem('token', 'new');
    tick();
    expect(Number(localStorage.getItem(LAST_ACTIVITY_KEY))).toBe(Date.now());
    expect(navigate).not.toHaveBeenCalled();
  });
});
