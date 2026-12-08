import { Component, Inject, Injectable, OnDestroy, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Observable, Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { PostShareService, SharedOriginal } from 'src/app/services/post-share.service';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { ProfileImageService } from 'src/app/services/Profile/profile-image.service';
import { POST_PRIVACY, privacyOf } from '../post-privacy';
import { storageUrl } from 'src/app/services/images/storage-url';

export interface PostShareDialogData {
  /** the feed item being shared (a normal post or a repost) */
  post: any;
  /** 'edit': open straight in the composer to change my repost's message / privacy */
  mode?: 'share' | 'edit';
}

/** What the dialog closes with: the new repost (Share to Feed) or my edited repost */
export interface PostShareDialogResult {
  reposted?: any;
  updated?: any;
}

/** The text shared outside NEXSUZ: a short line with the author and the start of the caption */
export function sharePostText(original: SharedOriginal | null): string {
  const who = original?.fullname ? `${original.fullname} on NEXSUZ` : 'A post on NEXSUZ';
  const caption = (original?.caption || '').replace(/\s+/g, ' ').trim();
  return caption ? `${who}: "${caption.length > 140 ? caption.slice(0, 137) + '...' : caption}"` : who;
}

/**
 * The Share popup of a feed post, and the "Share to Feed" composer (one dialog, two steps).
 *  - Share to Feed: a repost with my own message; the original is referenced, never copied.
 *  - Copy link: the post's permanent address (/p/{uuid}); it opens only for people who may see the post.
 *  - Signed-out visitors (a public post's page): Copy link and the other sites work; Share to Feed asks to sign in.
 *  - Facebook, Messenger, WhatsApp, LinkedIn, Email, the device's share sheet: public posts only (the server decides,
 *    can_share). They get the link-preview address, so the other site shows the post's title, text and picture.
 */
@Component({
  selector: 'app-post-share-dialog',
  templateUrl: './post-share-dialog.component.html',
  styleUrls: ['./post-share-dialog.component.css']
})
export class PostShareDialogComponent implements OnInit, OnDestroy {
  step: 'menu' | 'compose';
  readonly editing: boolean;
  readonly original: SharedOriginal;
  readonly privacy = POST_PRIVACY;
  readonly privacyOf = privacyOf;
  readonly canShare: boolean;
  readonly canNativeShare = typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function';
  readonly maxLength = 5000;
  readonly signedIn = PostShareService.signedIn();

  caption = '';
  status = 1;
  sending = false;
  error = '';
  copyState: 'idle' | 'copied' | 'manual' | 'messenger' | 'facebook' = 'idle';
  /** shown after Facebook was opened: what to do if Facebook refuses (never retried automatically) */
  fbHelp = false;
  /** Facebook's own setting that blocks sharing from websites when it is off */
  readonly facebookSettingsUrl = 'https://www.facebook.com/settings/?tab=applications';
  me: { name: string; photo: string | null } = { name: 'You', photo: null };

  /** the post's own page (Copy link) and the address given to other sites (link previews) */
  readonly permalink: string;
  readonly shareUrl: string;
  readonly messengerLink: SafeUrl | string | null;
  private destroy$ = new Subject<void>();

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: PostShareDialogData,
    private ref: MatDialogRef<PostShareDialogComponent, PostShareDialogResult>,
    private shares: PostShareService,
    private profile: ProfileService,
    private profileImages: ProfileImageService,
    private router: Router,
    sanitizer: DomSanitizer,
  ) {
    const post = data.post || {};
    this.editing = data.mode === 'edit';
    this.step = this.editing ? 'compose' : 'menu';
    this.canShare = !!post.can_share;
    this.original = post.is_repost ? (post.shared || { available: false }) : {
      available: true, id: post.id, posts_uuid: post.posts_uuid, fullname: post.fullname,
      photo_pic: post.photo_pic || post.profile_pic, caption: post.caption, status: Number(post.status),
      created_at: post.created_at, images: post.images || [], videos: post.videos || [],
    };
    this.permalink = PostShareService.permalink(post);
    this.shareUrl = PostShareService.shareUrl(post);
    if (this.editing) {
      this.caption = post.caption || '';
      this.status = Number(post.status ?? 1);
    }
    // Messenger: the app on phones; on desktop the link is copied and messenger.com opens to paste it
    this.messengerLink = this.isMobile ? sanitizer.bypassSecurityTrustUrl(`fb-messenger://share/?link=${this.enc}`) : null;
  }

  ngOnInit(): void {
    if (!this.signedIn) { return; }              // a visitor: no profile to show (Share to Feed asks to sign in)
    // a photo just changed in this session wins over the stored one
    let livePhoto = false;
    this.profileImages.photo$.pipe(takeUntil(this.destroy$)).subscribe(url => {
      if (url !== undefined) { livePhoto = true; this.me.photo = url ? storageUrl(url) : null; }
    });
    this.profile.getProfileByUserOnly().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        const m = res?.success ? res.message : null;
        const name = m ? [m.fname, m.lname].filter(Boolean).join(' ') : '';
        if (name) { this.me.name = name; }
      },
      error: () => { /* the composer works without the name */ }
    });
    // the profile photo, from the same source as "Create a post"
    this.profile.getProfileByBasicInfo().pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        const photo = res?.data?.photo_pic;
        if (!livePhoto && photo) { this.me.photo = storageUrl(photo); }
      },
      error: () => { /* the default avatar stays */ }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private get enc(): string { return encodeURIComponent(this.shareUrl); }
  private get isMobile(): boolean {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  }
  get text(): string { return sharePostText(this.original); }

  get facebookUrl(): string { return `https://www.facebook.com/sharer/sharer.php?u=${this.enc}`; }
  get whatsappUrl(): string { return `https://wa.me/?text=${encodeURIComponent(this.text + '\n' + this.shareUrl)}`; }
  get linkedinUrl(): string { return `https://www.linkedin.com/sharing/share-offsite/?url=${this.enc}`; }
  get emailUrl(): string {
    return `mailto:?subject=${encodeURIComponent(this.original.fullname ? 'A post by ' + this.original.fullname + ' on NEXSUZ' : 'A post on NEXSUZ')}`
      + `&body=${encodeURIComponent(this.text + '\n\n' + this.shareUrl)}`;
  }

  // ---------------------------------------------------------------- share to feed

  openComposer(): void {
    if (!this.canShare) { return; }
    if (!this.signedIn) {                        // a visitor: sign in, then back to this post
      this.ref.close();
      this.router.navigate(['/signin'], { queryParams: { returnUrl: '/p/' + this.data.post?.posts_uuid } });
      return;
    }
    this.error = '';
    this.step = 'compose';
  }

  back(): void {
    if (this.editing || this.sending) { return; }
    this.error = '';
    this.step = 'menu';
  }

  get tooLong(): boolean { return this.caption.length > this.maxLength; }

  submit(): void {
    if (this.sending || this.tooLong) { return; }
    this.sending = true;
    this.error = '';
    const uuid = this.data.post.posts_uuid;
    const call$ = this.editing
      ? this.shares.updateRepost(uuid, this.caption.trim(), this.status)
      : this.shares.repost(uuid, this.caption.trim(), this.status);

    call$.subscribe({
      next: (res: any) => {
        this.sending = false;
        if (!res?.success) { this.error = res?.message || 'Your share could not be posted.'; return; }
        this.ref.close(this.editing ? { updated: res.data } : { reposted: res.data });
      },
      error: (err) => {
        this.sending = false;
        this.error = err?.status === 429 && err?.error?.message
          ? err.error.message
          : err?.error?.message || 'Your share could not be posted. Please check your connection and try again.';
      }
    });
  }

  // ---------------------------------------------------------------- links

  /**
   * Facebook's share page (sharer.php: no login to NEXSUZ, no app, no token, no permissions). The person picks the
   * audience on Facebook. Computers: a share window; phones: the plain link, so the Facebook app can take it.
   * If the window is blocked the link opens in a new tab as usual.
   */
  openFacebook(ev: MouseEvent): void {
    this.fbHelp = true;
    if (this.isMobile || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0) { return; }
    const w = 600, h = 640;
    const left = Math.max(0, Math.round((window.screenX || 0) + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round((window.screenY || 0) + (window.outerHeight - h) / 2));
    // (no "noopener" feature: with it browsers return null even when the window opened, and the link would open a 2nd tab)
    const win = window.open(this.facebookUrl, 'nx-facebook-share', `width=${w},height=${h},left=${left},top=${top}`);
    if (win) {
      try { win.opener = null; } catch { /* already cut off */ }
      ev.preventDefault();                       // the window opened: the link itself does nothing
    }                                            // blocked: the link opens Facebook in a new tab instead
  }

  /** for pasting into Facebook by hand: the link that carries the preview (title, text and picture) */
  async copyForFacebook(): Promise<void> {
    this.copyState = (await PostShareService.copy(this.shareUrl)) ? 'facebook' : 'manual';
  }

  async copy(): Promise<void> {
    this.copyState = (await PostShareService.copy(this.permalink)) ? 'copied' : 'manual';
  }

  async messengerWeb(): Promise<void> {
    const ok = await PostShareService.copy(this.shareUrl);
    this.copyState = ok ? 'messenger' : 'manual';
    window.open('https://www.messenger.com/', '_blank', 'noopener');
  }

  selectLink(ev: Event): void { (ev.target as HTMLInputElement).select(); }

  async nativeShare(): Promise<void> {
    try {
      await (navigator as any).share({ title: 'NEXSUZ post', text: this.text, url: this.shareUrl });
      this.ref.close();
    } catch { /* cancelled: the popup stays open */ }
  }

  close(): void {
    if (!this.sending) { this.ref.close(); }
  }
}

/**
 * The post actions the Home feed, profiles and the post page share: open the Share popup, Copy link, Save post.
 * (Kept next to the dialog so the API service does not import the dialog.)
 */
@Injectable({ providedIn: 'root' })
export class PostShareActions {
  constructor(private dialog: MatDialog, private alert: NotificationsService, private shares: PostShareService) { }

  /** the Share popup (or, with mode 'edit', the composer for my own repost); emits what it closed with */
  openShare(post: any, mode: 'share' | 'edit' = 'share'): Observable<PostShareDialogResult | undefined> {
    const ref = this.dialog.open<PostShareDialogComponent, PostShareDialogData, PostShareDialogResult>(PostShareDialogComponent, {
      data: { post, mode }, width: '520px', maxWidth: '96vw', autoFocus: mode === 'edit', restoreFocus: true,
      panelClass: 'nx-share-post-dialog', ariaLabelledBy: 'ps-title',
    });
    return ref.afterClosed().pipe(map(r => {
      if (r?.reposted) { this.alert.toastrSuccess('Shared to your feed.'); }
      if (r?.updated) { this.alert.toastrSuccess('Your share was updated.'); }
      return r;
    }));
  }

  /** Copy link (the post's own page), with a confirmation */
  async copyLink(post: any): Promise<void> {
    if (await PostShareService.copy(PostShareService.permalink(post))) {
      this.alert.toastrSuccess('Link copied to clipboard.');
    } else {
      this.alert.toastrError('Your browser blocked copying. Open the post and copy the address bar instead.');
    }
  }

  /** Save / unsave at once; put back if the server refuses */
  toggleSave(post: any): void {
    if (post.saveBusy) { return; }
    const before = !!post.saved;
    post.saved = !before;
    post.saveBusy = true;
    this.shares.setSaved(post.posts_uuid, !before).subscribe({
      next: (res: any) => {
        post.saveBusy = false;
        if (res?.success === false) { post.saved = before; this.alert.toastrError(res.message || 'Could not update saved posts.'); return; }
        this.alert.toastrSuccess(post.saved ? 'Post saved.' : 'Removed from saved posts.');
      },
      error: (err) => {
        post.saveBusy = false;
        post.saved = before;
        this.alert.toastrError(err?.error?.message || 'Could not update saved posts. Please try again.');
      }
    });
  }

}
