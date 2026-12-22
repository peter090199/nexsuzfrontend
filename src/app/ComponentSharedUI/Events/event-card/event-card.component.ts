import { Component, Input } from '@angular/core';
import { EVENT_TYPES, FeedEvent } from 'src/app/services/Feed/feed-event.service';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parts(v: string | null) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(v || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const h = +m[4], min = m[5];
  return { y: +m[1], mo: +m[2] - 1, day: +m[3], dow: d.getDay(), time: `${h % 12 || 12}:${min} ${h < 12 ? 'AM' : 'PM'}`, date: `${m[1]}-${m[2]}-${m[3]}` };
}

/** "Mon, Jan 5, 2027 · 2:00 PM – 5:00 PM" in the time the organiser announced (no conversion) */
export function eventWhen(start: string, end: string | null): string {
  const s = parts(start);
  if (!s) return '';
  const year = s.y !== new Date().getFullYear() ? `, ${s.y}` : '';
  const head = `${DAYS[s.dow]}, ${MONTHS[s.mo]} ${s.day}${year} · ${s.time}`;
  const e = parts(end);
  if (!e) return head;
  if (e.date === s.date) return `${head} – ${e.time}`;
  const eYear = e.y !== new Date().getFullYear() ? `, ${e.y}` : '';
  return `${head} – ${DAYS[e.dow]}, ${MONTHS[e.mo]} ${e.day}${eYear} · ${e.time}`;
}

/** The event inside its feed post (Home feed, post page, profile posts, share preview). */
@Component({
  selector: 'app-event-card',
  templateUrl: './event-card.component.html',
  styleUrls: ['./event-card.component.css']
})
export class EventCardComponent {
  @Input() event!: FeedEvent;
  /** smaller, e.g. inside a share */
  @Input() compact = false;
  expanded = false;

  get when(): string { return eventWhen(this.event.start_at, this.event.end_at); }
  get typeLabel(): string { return (EVENT_TYPES.find(t => t.value === this.event.event_type) || EVENT_TYPES[0]).label; }
  get day(): string { return this.event.start_at?.slice(8, 10).replace(/^0/, '') || ''; }
  get month(): string { const m = +(this.event.start_at?.slice(5, 7) || 0); return m ? MONTHS[m - 1] : ''; }
  get hasMore(): boolean { return !!(this.event.description || this.event.registration_details); }
}
