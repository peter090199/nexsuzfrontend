import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { _url } from 'src/global-variables';

export type FeedEventType = 'in_person' | 'online' | 'hybrid';

/**
 * An event as the API returns it: on a feed post as post.event (every event is also a connections-only post).
 * start_at / end_at are "yyyy-MM-dd HH:mm" in the organiser's own time.
 */
export interface FeedEvent {
  uuid: string;
  post_id: number | null;
  title: string;
  description: string | null;
  category: string | null;
  event_type: FeedEventType;
  start_at: string;
  end_at: string | null;
  tz_offset: number;
  location: string | null;
  online_url: string | null;
  registration_details: string | null;
  cover_url: string | null;
  is_mine: boolean;
  ended: boolean;
}

export const EVENT_CATEGORIES = ['Networking', 'Workshop', 'Webinar', 'Conference', 'Job Fair', 'Seminar', 'Meetup', 'Other'];
export const EVENT_TYPES: { value: FeedEventType; label: string; icon: string }[] = [
  { value: 'in_person', label: 'In person', icon: 'place' },
  { value: 'online', label: 'Online', icon: 'videocam' },
  { value: 'hybrid', label: 'Hybrid', icon: 'devices' },
];

/** Home Feed events (backend: FeedEventController). */
@Injectable({ providedIn: 'root' })
export class FeedEventService {
  /** emits after a new event (and its post) is saved, so the Home feed reloads and shows it */
  readonly created$ = new Subject<FeedEvent>();

  constructor(private http: HttpClient) { }

  private headers(): HttpHeaders {
    // no Content-Type: FormData sets its own multipart boundary
    return new HttpHeaders({ Authorization: `Bearer ${sessionStorage.getItem('token') || ''}`, Accept: 'application/json' });
  }

  create(form: FormData): Observable<FeedEvent> {
    return this.http.post<any>(`${_url}events`, form, { headers: this.headers() }).pipe(
      map(res => res.data as FeedEvent), tap(ev => this.created$.next(ev)));
  }

  update(uuid: string, form: FormData): Observable<FeedEvent> {
    return this.http.post<any>(`${_url}events/${encodeURIComponent(uuid)}`, form, { headers: this.headers() }).pipe(
      map(res => res.data as FeedEvent));
  }

  remove(uuid: string): Observable<void> {
    return this.http.delete<any>(`${_url}events/${encodeURIComponent(uuid)}`, { headers: this.headers() }).pipe(
      map(() => undefined));
  }
}
