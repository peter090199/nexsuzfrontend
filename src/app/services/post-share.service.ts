import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { finalize, shareReplay } from 'rxjs/operators';
import { _url } from 'src/global-variables';

/** The original post as shown inside a repost ("available: false" when it was deleted or is no longer visible). */
export interface SharedOriginal {
  available: boolean;
  id?: number;
  posts_uuid?: string;
  author_code?: number | string;
  role_code?: string | null;
  fullname?: string | null;
  photo_pic?: string | null;
  caption?: string | null;
  status?: number;
  created_at?: string;
  images?: any[];
  videos?: any[];
}

/**
 * Feed sharing API (Laravel: App\Http\Controllers\Posts\PostShareController).
 * The server decides everything (who may see, share or save); the feed only mirrors it.
 * Requests that change something are de-duplicated: while one is in flight the same call returns it again.
 */
@Injectable({ providedIn: 'root' })
export class PostShareService {
  private inFlight = new Map<string, Observable<any>>();

  constructor(private http: HttpClient) { }


  private headers(): HttpHeaders {
    const token = sessionStorage.getItem('token') || '';
    return new HttpHeaders({ Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) });
  }

  static signedIn(): boolean { return !!sessionStorage.getItem('token'); }

  /** one request per key at a time: a double click gets the request already running */
  private once<T>(key: string, make: () => Observable<T>): Observable<T> {
    const running = this.inFlight.get(key);
    if (running) { return running as Observable<T>; }
    const req$ = make().pipe(finalize(() => this.inFlight.delete(key)), shareReplay(1));
    this.inFlight.set(key, req$);
    return req$;
  }

  /** the post page for a signed-in user (404 when missing or not allowed) */
  get(uuid: string): Observable<any> {
    return this.http.get(`${_url}posts/${encodeURIComponent(uuid)}`, { headers: this.headers() });
  }

  /** the post page for a signed-out visitor: public posts only */
  getPublic(uuid: string): Observable<any> {
    return this.http.get(`${_url}public/posts/${encodeURIComponent(uuid)}`, { headers: new HttpHeaders({ Accept: 'application/json' }) });
  }

  /** Share to Feed: my post that references the original (caption = my message) */
  repost(uuid: string, caption: string, status: number): Observable<any> {
    return this.once('repost:' + uuid, () =>
      this.http.post(`${_url}posts/${encodeURIComponent(uuid)}/repost`, { caption, status }, { headers: this.headers() }));
  }

  updateRepost(uuid: string, caption: string, status: number): Observable<any> {
    return this.once('repost-edit:' + uuid, () =>
      this.http.put(`${_url}posts/${encodeURIComponent(uuid)}/repost`, { caption, status }, { headers: this.headers() }));
  }

  setSaved(uuid: string, saved: boolean): Observable<any> {
    const url = `${_url}posts/${encodeURIComponent(uuid)}/save`;
    return this.once('save:' + uuid, () =>
      saved ? this.http.post(url, {}, { headers: this.headers() }) : this.http.delete(url, { headers: this.headers() }));
  }

  saved(page = 1): Observable<any> {
    return this.http.get(`${_url}posts/saved`, { headers: this.headers(), params: { page: String(page) } });
  }

  /** the post's permanent public address (/p/{uuid}); the API gives it, else it is built from this origin */
  static permalink(post: any): string {
    return post?.permalink || `${location.origin}/p/${post?.posts_uuid}`;
  }

  /** the link for other sites (link-preview page on the API); falls back to the permalink */
  static shareUrl(post: any): string {
    return post?.share_url || PostShareService.permalink(post);
  }

  /** Clipboard API, then the older copy command. Resolves false when the browser refuses both. */
  static async copy(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch {
      return false;
    }
  }
}
