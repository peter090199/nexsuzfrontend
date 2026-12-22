import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { FeedEvent, FeedEventService } from 'src/app/services/Feed/feed-event.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { CreateEventDialogComponent, joinDateTime, splitDateTime } from './create-event-dialog.component';

describe('CreateEventDialogComponent', () => {
  let fixture: ComponentFixture<CreateEventDialogComponent>;
  let cmp: CreateEventDialogComponent;
  let api: jasmine.SpyObj<FeedEventService>;
  let ref: { close: jasmine.Spy; disableClose: boolean };
  const nextWeek = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 7); return d; };

  async function setup(data: any = {}) {
    api = jasmine.createSpyObj('FeedEventService', ['create', 'update', 'list', 'remove']);
    ref = { close: jasmine.createSpy('close'), disableClose: true };
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [CreateEventDialogComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: FeedEventService, useValue: api },
        { provide: MatDialogRef, useValue: ref },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(CreateEventDialogComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillValid() {
    cmp.form.patchValue({ title: 'Career Fair', event_type: 'in_person', start_date: nextWeek(), start_time: '14:00', location: 'Manila' });
  }

  it('date helpers keep the wall-clock time exactly as entered', () => {
    expect(joinDateTime(new Date(2027, 0, 5), '09:30')).toBe('2027-01-05 09:30');
    expect(joinDateTime(null, '09:30')).toBeNull();
    const s = splitDateTime('2027-01-05 09:30');
    expect(s.date!.getDate()).toBe(5);
    expect(s.time).toBe('09:30');
  });

  it('missing required fields block submit and nothing is sent', async () => {
    await setup();
    cmp.submit();
    expect(api.create).not.toHaveBeenCalled();
    expect(cmp.c('title').hasError('required')).toBeTrue();
    expect(cmp.c('start_date').hasError('required')).toBeTrue();
    expect(cmp.c('start_time').hasError('required')).toBeTrue();
    expect(cmp.c('location').hasError('required')).toBeTrue();
  });

  it('location is required in person, the link online, both for hybrid', async () => {
    await setup();
    cmp.form.patchValue({ event_type: 'online', location: '', online_url: '' });
    expect(cmp.c('location').valid).toBeTrue();
    expect(cmp.c('online_url').hasError('required')).toBeTrue();
    cmp.c('online_url').setValue('meet.example.com');
    expect(cmp.c('online_url').hasError('pattern')).toBeTrue();
    cmp.form.patchValue({ event_type: 'hybrid' });
    expect(cmp.c('location').hasError('required')).toBeTrue();
  });

  it('the end cannot be before the start, and end date/time go together', async () => {
    await setup();
    fillValid();
    cmp.form.patchValue({ end_date: nextWeek(), end_time: '13:00' });
    expect(cmp.c('end_time').hasError('endBeforeStart')).toBeTrue();
    cmp.form.patchValue({ end_time: '' });
    expect(cmp.c('end_time').hasError('endPair')).toBeTrue();
    cmp.form.patchValue({ end_time: '17:00' });
    expect(cmp.form.valid).toBeTrue();
    expect(cmp.minEndDate).toEqual(nextWeek());
  });

  it('sends the event once (no double submit), with the offset, and closes with the saved event', async () => {
    await setup();
    fillValid();
    cmp.form.patchValue({ end_date: nextWeek(), end_time: '17:00', category: 'Job Fair', online_url: 'https://ignored.example' });
    const res = new Subject<FeedEvent>();
    api.create.and.returnValue(res.asObservable());

    cmp.submit();
    cmp.submit();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(cmp.saving).toBeTrue();
    fixture.detectChanges();
    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('button[type=submit]');
    expect(btn.disabled).toBeTrue();
    expect(btn.textContent).toContain('Creating');

    const fd = api.create.calls.mostRecent().args[0] as FormData;
    expect(fd.get('title')).toBe('Career Fair');
    expect(fd.get('start_at')).toBe(joinDateTime(nextWeek(), '14:00'));
    expect(fd.get('end_at')).toBe(joinDateTime(nextWeek(), '17:00'));
    expect(fd.get('category')).toBe('Job Fair');
    expect(fd.get('online_url')).toBeNull();          // in person: the link is not sent
    expect(fd.get('tz_offset')).toMatch(/^-?\d+$/);

    const saved = { uuid: 'u1' } as FeedEvent;
    res.next(saved); res.complete();
    expect(ref.close).toHaveBeenCalledWith(saved);
    expect(cmp.saving).toBeFalse();
  });

  it('API validation messages appear under the matching field', async () => {
    await setup();
    fillValid();
    api.create.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 422, error: { errors: { end_at: ['This event has already ended.'], cover: ['The cover image may be at most 5 MB.'] } }
    })));
    cmp.submit();
    expect(cmp.serverError('end_time')).toBe('This event has already ended.');
    expect(cmp.coverError).toBe('The cover image may be at most 5 MB.');
    expect(cmp.saving).toBeFalse();
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('shows the picked cover image in the form before saving (not blocked as unsafe)', async () => {
    await setup();
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'cover.png', { type: 'image/png' });
    cmp.onCoverPicked({ files: [file], value: 'cover.png' } as any);
    fixture.detectChanges();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.ev-cover img');
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toMatch(/^blob:/);
    expect(cmp.coverFile).toBe(file);
  });

  it('shows the saved cover when editing', async () => {
    await setup({ event: { uuid: 'e', title: 'T', event_type: 'online', start_at: '2027-01-01 10:00', end_at: null, online_url: 'https://x.test',
      cover_url: 'http://192.168.1.68:8000/storage/uploads/events/1/e/c.jpg' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ev-cover img').getAttribute('src')).toBe('http://192.168.1.68:8000/storage/uploads/events/1/e/c.jpg');
  });

  it('rejects a cover that is too big or not an image', async () => {
    await setup();
    const input = { files: [new File(['x'], 'a.gif', { type: 'image/gif' })], value: 'a.gif' } as any;
    cmp.onCoverPicked(input);
    expect(cmp.coverError).toContain('JPG, PNG or WEBP');
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'b.jpg', { type: 'image/jpeg' });
    cmp.onCoverPicked({ files: [big], value: 'b.jpg' } as any);
    expect(cmp.coverError).toContain('5 MB');
    expect(cmp.coverFile).toBeNull();
  });

  it('editing keeps the saved values visible and updates instead of creating', async () => {
    const event = {
      uuid: 'ev-1', title: 'Meetup', description: 'Hello', category: 'Meetup', event_type: 'hybrid',
      start_at: '2027-03-10 18:30', end_at: '2027-03-10 21:00', tz_offset: 480, location: 'BGC', online_url: 'https://x.test/j',
      registration_details: null, cover_url: 'https://api.test/storage/uploads/events/1/u/c.jpg', is_mine: true, ended: false, post_id: 5,

    } as FeedEvent;
    await setup({ event });
    expect(cmp.c('title').value).toBe('Meetup');
    expect(cmp.c('start_time').value).toBe('18:30');
    expect((cmp.c('start_date').value as Date).getDate()).toBe(10);
    expect(cmp.c('end_time').value).toBe('21:00');
    expect(cmp.coverPreview).toBe(event.cover_url);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Edit event');

    cmp.clearCover();
    api.update.and.returnValue(new Subject<FeedEvent>().asObservable());
    cmp.submit();
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update.calls.mostRecent().args[0]).toBe('ev-1');
    expect((api.update.calls.mostRecent().args[1] as FormData).get('remove_cover')).toBe('1');
    expect(api.create).not.toHaveBeenCalled();
  });

  it('Cancel closes straight away when nothing was typed, and asks with the app alert otherwise', async () => {
    await setup();
    const popup = spyOn(TestBed.inject(NotificationsService), 'popupWarning');
    cmp.cancel();
    expect(ref.close).toHaveBeenCalledTimes(1);
    expect(popup).not.toHaveBeenCalled();
  });

  it('the discard alert: No keeps the form open, Yes closes it, and a second click does not open two alerts', async () => {
    await setup();
    const popup = spyOn(TestBed.inject(NotificationsService), 'popupWarning');
    cmp.form.markAsDirty();
    await fakeAsync(() => {
      popup.and.returnValue(Promise.resolve({ isConfirmed: false } as any));
      cmp.cancel();
      cmp.cancel();                                          // double click while the alert is open
      flushMicrotasks();
      expect(popup).toHaveBeenCalledTimes(1);
      expect(popup).toHaveBeenCalledWith('Discard this event?', 'What you entered will be lost.');
      expect(ref.close).not.toHaveBeenCalled();              // "No": the form stays open

      popup.and.returnValue(Promise.resolve({ isConfirmed: true } as any));
      cmp.cancel();
      flushMicrotasks();
      expect(ref.close).toHaveBeenCalledTimes(1);            // "Yes": closed
    })();
  });
});
