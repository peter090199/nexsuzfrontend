import { Component, Inject, OnDestroy, Optional } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { EVENT_CATEGORIES, EVENT_TYPES, FeedEvent, FeedEventService, FeedEventType } from 'src/app/services/Feed/feed-event.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';

export interface CreateEventDialogData { event?: FeedEvent | null }

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const URL_PATTERN = /^https?:\/\/[^\s]+\.[^\s]+$/i;
/** an event with no end time is treated as this long (same rule as the API) */
const DEFAULT_LENGTH_MIN = 180;

/** "yyyy-MM-dd HH:mm" from a date-picker Date and an "HH:mm" time */
export function joinDateTime(date: Date | null, time: string | null): string | null {
  if (!date || !time || !/^\d{2}:\d{2}$/.test(time)) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${time}`;
}

/** Date (local midnight) + "HH:mm" from "yyyy-MM-dd HH:mm" */
export function splitDateTime(v: string | null): { date: Date | null; time: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(v || '');
  return m ? { date: new Date(+m[1], +m[2] - 1, +m[3]), time: `${m[4]}:${m[5]}` } : { date: null, time: '' };
}

function toLocal(v: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(v)!;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

/** Create / edit an event from the Home Feed composer ("Event" button). */
@Component({
  selector: 'app-create-event-dialog',
  templateUrl: './create-event-dialog.component.html',
  styleUrls: ['./create-event-dialog.component.css']
})
export class CreateEventDialogComponent implements OnDestroy {
  readonly categories = EVENT_CATEGORIES;
  readonly types = EVENT_TYPES;
  readonly editing: FeedEvent | null;
  readonly today = new Date(new Date().setHours(0, 0, 0, 0));

  form: FormGroup;
  saving = false;
  coverFile: File | null = null;
  /** saved cover (https URL from the API) or the picked file's local preview (blob: URL, trusted: we made it) */
  coverPreview: string | SafeUrl | null = null;
  coverError = '';
  private removeCover = false;
  private confirming = false;
  private objectUrl: string | null = null;
  private sub = new Subscription();

  constructor(
    private fb: FormBuilder,
    private events: FeedEventService,
    private alert: NotificationsService,
    private sanitizer: DomSanitizer,
    @Optional() private dialogRef: MatDialogRef<CreateEventDialogComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) data: CreateEventDialogData | null
  ) {
    this.editing = data?.event || null;
    const e = this.editing;
    const start = splitDateTime(e?.start_at || null);
    const end = splitDateTime(e?.end_at || null);

    this.form = this.fb.group({
      title: [e?.title || '', [Validators.required, Validators.maxLength(150), this.notBlank]],
      category: [e?.category || ''],
      event_type: [e?.event_type || 'in_person' as FeedEventType, Validators.required],
      start_date: [start.date, Validators.required],
      start_time: [start.time, Validators.required],
      end_date: [end.date],
      end_time: [end.time],
      location: [e?.location || '', Validators.maxLength(255)],
      online_url: [e?.online_url || '', [Validators.maxLength(500), Validators.pattern(URL_PATTERN)]],
      description: [e?.description || '', Validators.maxLength(5000)],
      registration_details: [e?.registration_details || '', Validators.maxLength(2000)],
    }, { validators: [this.datesValid] });

    this.coverPreview = e?.cover_url || null;
    this.applyTypeRules(this.form.value.event_type);
    this.sub.add(this.form.get('event_type')!.valueChanges.subscribe(t => this.applyTypeRules(t)));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  get type(): FeedEventType { return this.form.get('event_type')!.value; }
  get needsPlace(): boolean { return this.type !== 'online'; }
  get needsLink(): boolean { return this.type !== 'in_person'; }
  /** the end date cannot be before the start date */
  get minEndDate(): Date { return this.form.get('start_date')!.value || this.today; }

  c(name: string): AbstractControl { return this.form.get(name)!; }

  /** Location is required for in-person/hybrid, the link for online/hybrid (same rules as the API) */
  private applyTypeRules(type: FeedEventType): void {
    const loc = this.c('location');
    const url = this.c('online_url');
    loc.setValidators(type !== 'online' ? [Validators.required, Validators.maxLength(255), this.notBlank] : [Validators.maxLength(255)]);
    url.setValidators(type !== 'in_person' ? [Validators.required, Validators.maxLength(500), Validators.pattern(URL_PATTERN)]
      : [Validators.maxLength(500), Validators.pattern(URL_PATTERN)]);
    loc.updateValueAndValidity({ emitEvent: false });
    url.updateValueAndValidity({ emitEvent: false });
  }

  private notBlank: ValidatorFn = (ctl: AbstractControl): ValidationErrors | null =>
    typeof ctl.value === 'string' && ctl.value.length && !ctl.value.trim() ? { required: true } : null;

  /** end date and end time go together; the end is not before the start; a new event has not already ended */
  private datesValid: ValidatorFn = (g: AbstractControl): ValidationErrors | null => {
    const v = (g as FormGroup).getRawValue();
    const start = joinDateTime(v.start_date, v.start_time);
    const hasEndDate = !!v.end_date, hasEndTime = !!v.end_time;
    const set = (name: string, key: string | null) => {
      const ctl = g.get(name)!;
      const others = { ...(ctl.errors || {}) };
      delete others['endPair']; delete others['endBeforeStart']; delete others['ended'];
      const next = key ? { ...others, [key]: true } : others;
      ctl.setErrors(Object.keys(next).length ? next : null);
    };
    set('end_date', null); set('end_time', null); set('start_time', null);

    if (hasEndDate !== hasEndTime) { set(hasEndDate ? 'end_time' : 'end_date', 'endPair'); return { endPair: true }; }
    if (!start) return null;
    const end = joinDateTime(v.end_date, v.end_time);
    if (end && end < start) { set('end_time', 'endBeforeStart'); return { endBeforeStart: true }; }
    if (!this.editing) {
      const last = end ? toLocal(end) : new Date(toLocal(start).getTime() + DEFAULT_LENGTH_MIN * 60000);
      if (last.getTime() < Date.now()) { set(end ? 'end_time' : 'start_time', 'ended'); return { ended: true }; }
    }
    return null;
  };

  // ---------- cover image ----------
  onCoverPicked(input: HTMLInputElement): void {
    const file = input.files && input.files[0];
    input.value = '';                       // the same file can be picked again after removing it
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) { this.coverError = 'Choose a JPG, PNG or WEBP image.'; return; }
    if (file.size > MAX_COVER_BYTES) { this.coverError = 'The cover image may be at most 5 MB.'; return; }
    this.coverError = '';
    this.coverFile = file;
    this.removeCover = false;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    // Angular blocks blob: URLs in [src] ("unsafe:blob:..."), which hid the preview: this one comes from the user's own file
    this.coverPreview = this.sanitizer.bypassSecurityTrustUrl(this.objectUrl);
    this.form.markAsDirty();
  }

  clearCover(): void {
    this.coverFile = null;
    this.coverError = '';
    this.removeCover = !!this.editing?.cover_url;
    if (this.objectUrl) { URL.revokeObjectURL(this.objectUrl); this.objectUrl = null; }
    this.coverPreview = null;
    this.form.markAsDirty();
  }

  // ---------- actions ----------
  /** Cancel / Close: asks with the app's Yes/No alert before throwing away what was typed */
  cancel(): void {
    if (this.saving || this.confirming) return;
    if (!this.form.dirty) { this.dialogRef?.close(); return; }
    this.confirming = true;
    this.alert.popupWarning(this.editing ? 'Discard changes?' : 'Discard this event?',
      this.editing ? 'Your changes to this event will be lost.' : 'What you entered will be lost.')
      .then(result => { if (result.isConfirmed) this.dialogRef?.close(); })
      .finally(() => (this.confirming = false));
  }

  submit(): void {
    if (this.saving) return;                 // no double submit
    this.form.markAllAsTouched();
    this.form.updateValueAndValidity();
    if (this.form.invalid) {
      setTimeout(() => (document.querySelector('.ev-dialog .mat-form-field-invalid input, .ev-dialog .mat-form-field-invalid textarea, .ev-dialog .mat-form-field-invalid mat-select') as HTMLElement | null)?.focus(), 0);
      return;
    }

    const v = this.form.getRawValue();
    const start = joinDateTime(v.start_date, v.start_time)!;
    const end = joinDateTime(v.end_date, v.end_time);
    const fd = new FormData();
    fd.append('title', v.title.trim());
    fd.append('event_type', v.event_type);
    fd.append('start_at', start);
    if (end) fd.append('end_at', end);
    // the organiser's UTC offset on the event's own date (handles daylight saving)
    fd.append('tz_offset', String(-toLocal(start).getTimezoneOffset()));
    if (v.category) fd.append('category', v.category);
    if (this.needsPlace && v.location.trim()) fd.append('location', v.location.trim());
    if (this.needsLink && v.online_url.trim()) fd.append('online_url', v.online_url.trim());
    if (v.description.trim()) fd.append('description', v.description.trim());
    if (v.registration_details.trim()) fd.append('registration_details', v.registration_details.trim());
    if (this.coverFile) fd.append('cover', this.coverFile);
    else if (this.removeCover) fd.append('remove_cover', '1');

    this.saving = true;
    this.dialogRef && (this.dialogRef.disableClose = true);
    const req = this.editing ? this.events.update(this.editing.uuid, fd) : this.events.create(fd);
    req.subscribe({
      next: (saved) => {
        this.saving = false;
        this.alert.toastrSuccess(this.editing ? 'Event updated.' : 'Event created.');
        this.dialogRef?.close(saved);
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.showServerErrors(err);
      }
    });
  }

  /** 422 from the API: put each message under its field; anything else as one message */
  private showServerErrors(err: HttpErrorResponse): void {
    const errors = err?.error?.errors || {};
    const map: Record<string, string> = { start_at: 'start_time', end_at: 'end_time', cover: '' };
    let placed = false;
    for (const key of Object.keys(errors)) {
      const msg = Array.isArray(errors[key]) ? errors[key][0] : String(errors[key]);
      if (key === 'cover') { this.coverError = msg; placed = true; continue; }
      const ctl = this.form.get(map[key] ?? key);
      if (ctl) { ctl.setErrors({ ...(ctl.errors || {}), server: msg }); ctl.markAsTouched(); placed = true; }
    }
    if (!placed) this.alert.toastrError(err?.error?.message || 'Could not save the event. Please try again.');
  }

  serverError(name: string): string | null { return this.c(name).errors?.['server'] || null; }
}
