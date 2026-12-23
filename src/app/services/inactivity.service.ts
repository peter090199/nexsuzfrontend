import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { NavigationEnd, Router } from '@angular/router';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Subscription, of } from 'rxjs';
import { catchError, filter, finalize, timeout } from 'rxjs/operators';
import { _url } from 'src/global-variables';
import { forgetSession } from './signIn/remembered-session';
import { SessionTimeoutDialogComponent } from '../ComponentSharedUI/session-timeout-dialog/session-timeout-dialog.component';
import { clearSessionAfterLogout } from 'src/app/services/Global/session-storage';

/** 30 minutes without user activity ends the sign-in; the warning comes 5 minutes before. */
export const IDLE_LIMIT_MS = 30 * 60 * 1000;
export const IDLE_WARNING_MS = 25 * 60 * 1000;
/** Last user activity (ms), shared by every tab of the app through localStorage. */
export const LAST_ACTIVITY_KEY = 'nx_last_activity';
/** Set by the tab that sends the logout request, so the other tabs don't send it again. */
const LOGOUT_LOCK_KEY = 'nx_idle_logout';
const CHANNEL = 'nexsuz-session';
const WRITE_EVERY_MS = 5000;   // activity is written at most every 5 s: precise enough for a 30-minute rule
const TICK_MS = 1000;

/** How long this browser's user has been inactive, from the shared timestamp (null when unknown). */
export function idleMs(now = Date.now()): number | null {
  try {
    const at = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return at > 0 ? Math.max(0, now - at) : null;
  } catch {
    return null;
  }
}

/**
 * Signing in is activity: called before the new token is stored, so the first API calls don't report the idle time
 * left over from an earlier visit (the API would refuse the brand-new token).
 */
export function restartIdleClock(): void {
  try { localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now())); } catch { /* ignore */ }
}

/**
 * The one place that watches for inactivity, for every signed-in role (DEF-USERS, DEF-CLIENT, DEF-ADMIN,
 * DEF-MASTERADMIN), started once by AppComponent.
 *
 *  - Activity = mouse, clicks, keys, scrolling, touch and page navigation. Only these reset the clock; API calls,
 *    polling and timers never do.
 *  - The clock is a timestamp in localStorage, so every tab shares it, and it is checked against Date.now() each
 *    second and whenever the page becomes visible again: a throttled background tab, a locked phone or a closed
 *    browser ("Remember me") all get the right answer when they come back.
 *  - At 25 minutes the visible tab shows the warning; at 30 minutes one tab logs out on the server and every tab
 *    drops its session (BroadcastChannel, with the storage event as fallback) and opens the sign-in page.
 *  - The API refuses idle tokens on its own as well (App\Auth\SanctumIdleTimeout), using the X-Nx-Idle header
 *    that SessionActivityInterceptor adds from idleMs().
 */
@Injectable({ providedIn: 'root' })
export class InactivityService implements OnDestroy {
  private started = false;
  private listening = false;
  private hadToken = false;
  private expiring = false;
  private lastWrite = 0;
  private tickHandle: any = null;
  private dialogRef: MatDialogRef<SessionTimeoutDialogComponent> | null = null;
  private channel: BroadcastChannel | null = null;
  private navSub?: Subscription;

  private readonly activityEvents = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'touchmove', 'pointerdown'];
  private readonly onActivity = () => this.markActive();
  private readonly onVisible = () => this.tick();
  private readonly onStorage = (e: StorageEvent) => this.storageChanged(e);

  constructor(private zone: NgZone, private http: HttpClient, private router: Router, private dialog: MatDialog) { }

  /** Called once by AppComponent. */
  start(): void {
    if (this.started) { return; }
    this.started = true;
    this.hadToken = !!this.token();

    // a tab reopened or reloaded after 30 idle minutes must not show anything first
    if (this.hadToken) {
      const idle = idleMs();
      if (idle === null) { this.writeActivity(Date.now()); } else if (idle >= IDLE_LIMIT_MS) { this.expire('idle'); return; }
    }

    this.zone.runOutsideAngular(() => {
      this.tickHandle = setInterval(() => this.tick(), TICK_MS);
      document.addEventListener('visibilitychange', this.onVisible);
      window.addEventListener('focus', this.onVisible);
      window.addEventListener('pageshow', this.onVisible);
      window.addEventListener('storage', this.onStorage);
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(CHANNEL);
        this.channel.onmessage = (e) => { if (e.data?.type === 'logout') { this.zone.run(() => this.expire('remote')); } };
      }
    });
    // moving between pages counts as activity
    this.navSub = this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.markActive());
    this.tick();
  }

  ngOnDestroy(): void { this.stop(); }

  stop(): void {
    if (this.tickHandle) { clearInterval(this.tickHandle); this.tickHandle = null; }
    this.detach();
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('focus', this.onVisible);
    window.removeEventListener('pageshow', this.onVisible);
    window.removeEventListener('storage', this.onStorage);
    this.channel?.close();
    this.channel = null;
    this.navSub?.unsubscribe();
    this.started = false;
  }

  /** A user action. Ignored while the warning is open: only "Stay logged in" may extend the session. */
  markActive(): void {
    if (this.dialogRef || this.expiring || !this.token()) { return; }
    // After sleep or a locked screen the first mouse move can arrive before the timer does. It must not restart a
    // clock that already ran out: tick() decides (log out / warn), or starts the clock of a new sign-in.
    if (!this.hadToken || (idleMs() ?? 0) >= IDLE_WARNING_MS) { this.tick(); return; }
    const now = Date.now();
    if (now - this.lastWrite >= WRITE_EVERY_MS) { this.writeActivity(now); }
  }

  /** "Stay logged in": the server must still accept the session, then the clock restarts. */
  staySignedIn(): Promise<boolean> {
    return new Promise(resolve => {
      this.http.get(_url + 'user', { headers: this.authHeaders() }).pipe(timeout(10000)).subscribe({
        next: (user: any) => {
          if (user && user.success === false) { this.expire('server'); resolve(false); return; }
          this.writeActivity(Date.now());
          this.closeDialog();
          resolve(true);
        },
        error: (err) => {
          if (err?.status === 401 || err?.status === 403) { this.expire('server'); }
          resolve(false);   // network trouble: the warning stays and the 30-minute limit still applies
        }
      });
    });
  }

  /**
   * Ends the sign-in in this tab. 'idle' and 'user' also log out on the server (once for all tabs);
   * 'server' (the API already refused the token) and 'remote' (another tab did it) only clean up here.
   */
  expire(reason: 'idle' | 'user' | 'server' | 'remote'): void {
    if (this.expiring) { return; }
    this.expiring = true;
    this.closeDialog();
    const token = this.token();

    // two tabs can reach 30 minutes within the same second: only the first one sends the logout request
    if (reason === 'idle') {
      try {
        const lockedAt = Number(localStorage.getItem(LOGOUT_LOCK_KEY));
        if (lockedAt > 0 && Date.now() - lockedAt < 15000) { reason = 'remote'; }
      } catch { /* ignore */ }
    }

    if (reason !== 'remote') {
      try { localStorage.setItem(LOGOUT_LOCK_KEY, String(Date.now())); } catch { /* storage event fallback only */ }
      try { this.channel?.postMessage({ type: 'logout' }); } catch { /* ignore */ }
    }

    const callServer = token && (reason === 'idle' || reason === 'user');
    if (!callServer) { this.finishLogout(); return; }
    this.http.post(_url + 'logout', {}, { headers: this.authHeaders() }).pipe(
      timeout(5000),
      catchError(() => of(null)),   // already revoked by the API's own idle check, or offline: clean up anyway
      finalize(() => this.finishLogout())
    ).subscribe();
  }

  // ---------------------------------------------------------------------------------------------------------

  private tick(): void {
    if (this.expiring) { return; }
    const hasToken = !!this.token();
    if (hasToken && !this.hadToken) { this.writeActivity(Date.now()); }   // just signed in
    this.hadToken = hasToken;

    if (!hasToken) {
      if (this.listening) { this.detach(); }
      if (this.dialogRef) { this.zone.run(() => this.closeDialog()); }
      return;
    }
    if (!this.listening) { this.attach(); }

    let idle = idleMs();
    if (idle === null) { this.writeActivity(Date.now()); idle = 0; }   // cleared by another tab: see storageChanged

    if (idle >= IDLE_LIMIT_MS) {
      this.zone.run(() => this.expire('idle'));
    } else if (idle >= IDLE_WARNING_MS) {
      // one warning, in the tab the user is looking at; a hidden tab shows it when it becomes visible
      if (!this.dialogRef && document.visibilityState === 'visible') { this.zone.run(() => this.openDialog()); }
    } else if (this.dialogRef) {
      this.zone.run(() => this.closeDialog());   // "Stay logged in" or activity in another tab
    }
  }

  private openDialog(): void {
    this.dialogRef = this.dialog.open(SessionTimeoutDialogComponent, {
      width: '440px', maxWidth: '92vw', disableClose: true, autoFocus: true, restoreFocus: false,
      panelClass: 'session-timeout-panel', data: { stay: () => this.staySignedIn(), logout: () => this.expire('user') }
    });
  }

  private closeDialog(): void {
    const ref = this.dialogRef;
    this.dialogRef = null;
    ref?.close();
  }

  private storageChanged(e: StorageEvent): void {
    if (this.expiring || !this.token()) { return; }
    if (e.key === LOGOUT_LOCK_KEY && e.newValue) {
      this.zone.run(() => this.expire('remote'));
    } else if (e.key === null) {
      // localStorage.clear(): another tab logged out by hand. Ask the server whether this tab's token still works.
      this.http.get(_url + 'user', { headers: this.authHeaders() }).subscribe({
        next: (user: any) => { if (user && user.success === false) { this.zone.run(() => this.expire('server')); } },
        error: (err) => { if (err?.status === 401 || err?.status === 403) { this.zone.run(() => this.expire('server')); } }
      });
    } else {
      this.tick();   // activity from another tab: closes a warning that is open here
    }
  }

  /** Same clean-up as the existing logout (SharedRoutinesService.resetLocalState), then the sign-in page. */
  private finishLogout(): void {
    try {
      clearSessionAfterLogout(); // keeps the "intro seen" flag: no Earth intro after logout
      forgetSession();
      const remembered = localStorage.getItem('nexsuz_remembered_email');   // the "Remember me" email survives logout
      localStorage.clear();
      if (remembered) { localStorage.setItem('nexsuz_remembered_email', remembered); }
      localStorage.setItem('showWebsiteChat', 'false');
      localStorage.setItem('cookiesAccepted', 'true');
    } catch { /* ignore */ }
    this.detach();
    this.navigateToSignIn();
  }

  /** Full page load, like the other logouts: every service and cached screen starts clean. */
  protected navigateToSignIn(): void {
    window.location.href = '/signin?session=expired';
  }

  private attach(): void {
    this.zone.runOutsideAngular(() => {
      for (const ev of this.activityEvents) { document.addEventListener(ev, this.onActivity, { passive: true, capture: true }); }
      window.addEventListener('scroll', this.onActivity, { passive: true, capture: true });   // capture: scrolling panels too
    });
    this.listening = true;
  }

  private detach(): void {
    for (const ev of this.activityEvents) { document.removeEventListener(ev, this.onActivity, { capture: true }); }
    window.removeEventListener('scroll', this.onActivity, { capture: true });
    this.listening = false;
  }

  private writeActivity(at: number): void {
    this.lastWrite = at;
    try { localStorage.setItem(LAST_ACTIVITY_KEY, String(at)); } catch { /* ignore */ }
  }

  private token(): string | null {
    try { return sessionStorage.getItem('token'); } catch { return null; }
  }

  private authHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.token()}`, Accept: 'application/json' });
  }
}
