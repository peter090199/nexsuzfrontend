import { Injectable } from '@angular/core';

/**
 * Where to send someone after they sign up / verify their email / sign in, e.g. back to "/jobs/<slug>/apply".
 *
 * The destination travels in the address (?redirect=...) and is also remembered for a day in localStorage, because
 * the email activation link opens in a new tab without the original query string.
 *
 * Only paths inside this app are ever accepted ("/something"), never "//host" or "https://..." (no open redirect).
 */
@Injectable({ providedIn: 'root' })
export class PostAuthRedirectService {
  private readonly KEY = 'nx_post_auth_redirect';
  private readonly TTL_MS = 24 * 60 * 60 * 1000;

  static isSafe(url: string | null | undefined): url is string {
    if (!url || typeof url !== 'string') { return false; }
    const u = url.trim();
    return u.startsWith('/') && !u.startsWith('//') && !u.startsWith('/\\') && !/[\r\n]/.test(u) && u.length <= 500;
  }

  remember(url: string | null | undefined): void {
    if (!PostAuthRedirectService.isSafe(url)) { return; }
    try { localStorage.setItem(this.KEY, JSON.stringify({ url, at: Date.now() })); } catch { /* storage unavailable */ }
  }

  /** the remembered destination, if any and not expired (it stays until consume()) */
  peek(): string | null {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) { return null; }
      const { url, at } = JSON.parse(raw);
      if (!PostAuthRedirectService.isSafe(url) || Date.now() - Number(at) > this.TTL_MS) { this.clear(); return null; }
      return url;
    } catch { return null; }
  }

  /** the given destination if it is safe, otherwise the remembered one; either way it is forgotten afterwards */
  consume(fromQuery?: string | null): string | null {
    const url = PostAuthRedirectService.isSafe(fromQuery) ? fromQuery : this.peek();
    this.clear();
    return url;
  }

  clear(): void {
    try { localStorage.removeItem(this.KEY); } catch { /* ignore */ }
  }
}
