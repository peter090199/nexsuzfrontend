import { Component, ElementRef, Inject, ViewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { environment } from 'src/environments/environment';

/** What a shared job carries: only what the public job page itself shows. */
export interface ShareJobData {
  title: string;
  company: string | null;
  url: string;
}

/** The text shared everywhere: "Job Opportunity: <title> at <company>" + "View job details and apply:" */
export function shareJobText(d: ShareJobData): string {
  return `Job Opportunity: ${d.title}${d.company ? ' at ' + d.company : ''}\n\nView job details and apply:`;
}

/**
 * The "Share job" popup (desktop, or any browser without a native share sheet): the job's public link with
 * Copy link, Facebook, Messenger and Email. Uses only the official share address formats, every value URL-encoded.
 */
@Component({
  selector: 'app-share-job-dialog',
  templateUrl: './share-job-dialog.component.html',
  styleUrls: ['./share-job-dialog.component.css']
})
export class ShareJobDialogComponent {
  @ViewChild('linkInput') linkInput?: ElementRef<HTMLInputElement>;

  copyState: 'idle' | 'copied' | 'manual' | 'messenger' = 'idle';
  readonly canNativeShare = typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function';

  constructor(@Inject(MAT_DIALOG_DATA) public data: ShareJobData, private ref: MatDialogRef<ShareJobDialogComponent>,
    sanitizer: DomSanitizer) {
    const enc = encodeURIComponent(data.url);
    if (this.isMobile) {
      this.messengerHref = `fb-messenger://share/?link=${enc}`;
      this.messengerUrl = sanitizer.bypassSecurityTrustUrl(this.messengerHref);
    } else {
      const appId = (environment as any).facebookAppId;
      this.messengerHref = appId
        ? `https://www.facebook.com/dialog/send?app_id=${encodeURIComponent(appId)}&link=${enc}&redirect_uri=${enc}`
        : null;
      this.messengerUrl = this.messengerHref;
    }
  }

  private get enc(): string { return encodeURIComponent(this.data.url); }

  get facebookUrl(): string { return `https://www.facebook.com/sharer/sharer.php?u=${this.enc}`; }

  /**
   * Messenger: the app link on phones; on desktop only Facebook's Send dialog, which needs an App ID.
   * Computed once: Angular would otherwise mark the fb-messenger: scheme "unsafe", so that one fixed address
   * (our own encoded job link inside it) is marked trusted.
   */
  readonly messengerUrl: SafeUrl | string | null;
  /** the plain address behind messengerUrl (tests, debugging) */
  readonly messengerHref: string | null;

  get emailUrl(): string {
    const subject = `Job Opportunity: ${this.data.title}${this.data.company ? ' at ' + this.data.company : ''}`;
    const body = `${shareJobText(this.data)}\n${this.data.url}`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  private get isMobile(): boolean {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  }

  /** Clipboard API first; then the older copy command; if both are refused, select the link for Ctrl+C / long-press */
  async copy(): Promise<void> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(this.data.url);
        this.copyState = 'copied';
        return;
      }
      throw new Error('no clipboard');
    } catch {
      const input = this.linkInput?.nativeElement;
      if (input) {
        input.focus();
        input.select();
        try {
          if (document.execCommand && document.execCommand('copy')) { this.copyState = 'copied'; return; }
        } catch { /* fall through */ }
      }
      this.copyState = 'manual';
    }
  }

  /**
   * Desktop Messenger without a Facebook App ID: Facebook has no official address that fills in a Messenger
   * message on desktop without one, so the link is copied first and Messenger opens in a new tab to paste it.
   * (Copy before opening: once the new tab has focus the page may no longer write to the clipboard.)
   */
  async messengerWeb(): Promise<void> {
    await this.copy();
    if (this.copyState === 'copied') { this.copyState = 'messenger'; }
    window.open('https://www.messenger.com/', '_blank', 'noopener');
  }

  selectLink(ev: Event): void { (ev.target as HTMLInputElement).select(); }

  /** "More options": the system share sheet, where the browser has one (e.g. Edge / Chrome on Windows, Safari) */
  async nativeShare(): Promise<void> {
    try {
      await (navigator as any).share({ title: this.data.title, text: shareJobText(this.data), url: this.data.url });
      this.ref.close();
    } catch { /* cancelled or refused: the popup stays open */ }
  }

  close(): void { this.ref.close(); }
}
