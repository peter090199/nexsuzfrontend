import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { FeedEvent } from 'src/app/services/Feed/feed-event.service';
import { EventCardComponent, eventWhen } from './event-card.component';

describe('EventCardComponent', () => {
  const y = new Date().getFullYear();
  const ev = (over: Partial<FeedEvent> = {}): FeedEvent => ({
    uuid: 'a', post_id: 1, title: 'Career Fair', description: 'Meet recruiters', category: 'Job Fair', event_type: 'hybrid',
    start_at: `${y + 1}-01-05 14:00`, end_at: null, tz_offset: 480, location: 'Manila', online_url: 'https://meet.example/x',
    registration_details: null, cover_url: null, is_mine: false, ended: false, ...over,
  });

  it('formats the time as the organiser announced it', () => {
    expect(eventWhen(`${y}-03-02 09:05`, `${y}-03-02 17:30`)).toMatch(/^\w{3}, Mar 2 · 9:05 AM – 5:30 PM$/);
    expect(eventWhen(`${y + 1}-01-05 00:00`, null)).toContain(`Jan 5, ${y + 1} · 12:00 AM`);
    expect(eventWhen(`${y}-03-02 20:00`, `${y}-03-03 02:00`)).toContain('Mar 3');
  });

  it('shows the event details inside the post, with a safe join link', async () => {
    await TestBed.configureTestingModule({ imports: [NexsuzTestingModule], declarations: [EventCardComponent], schemas: [NO_ERRORS_SCHEMA] }).compileComponents();
    const f = TestBed.createComponent(EventCardComponent);
    f.componentInstance.event = ev();
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.ec-name')!.textContent).toContain('Career Fair');
    expect(el.querySelector('.ec-day')!.textContent).toContain('5');
    expect(el.textContent).toContain('Manila');
    expect(el.textContent).toContain('Hybrid');
    const a = el.querySelector('a') as HTMLAnchorElement;
    expect(a.rel).toContain('noopener');
    expect(el.querySelector('.ec-more')).toBeNull();
    (el.querySelector('.ec-link') as HTMLButtonElement).click();
    f.detectChanges();
    expect(el.querySelector('.ec-more')!.textContent).toContain('Meet recruiters');

    f.componentInstance.event = ev({ ended: true });
    f.detectChanges();
    expect(el.textContent).toContain('Ended');
  });
});
