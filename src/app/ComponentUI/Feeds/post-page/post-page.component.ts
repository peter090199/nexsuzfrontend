import { Component, OnDestroy, OnInit } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { PostShareService } from 'src/app/services/post-share.service';
import { PostShareActions } from 'src/app/ComponentSharedUI/Public/post-share-dialog/post-share-dialog.component';
import { PostReactionByIdService } from 'src/app/services/Reaction/post-reaction-by-id.service';
import { PostUploadImagesService } from 'src/app/services/post-upload-images.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ImageLightboxService } from 'src/app/ComponentSharedUI/ImageLightbox/image-lightbox.service';
import { ReactionPostComponent } from 'src/app/ComponentSharedUI/ReactionEmoji/reaction-post/reaction-post.component';
import { PostUIComponent } from 'src/app/ComponentSharedUI/Public/post-ui/post-ui.component';
import { CreateEventDialogComponent } from 'src/app/ComponentSharedUI/Events/create-event-dialog/create-event-dialog.component';
import { applyMyReaction, emptySummary } from 'src/app/ComponentSharedUI/Reactions/reaction-meta';
import { privacyOf } from 'src/app/ComponentSharedUI/Public/post-privacy';
import { profileLink } from 'src/app/ComponentSharedUI/Public/profile-link';
import { _url } from 'src/global-variables';

/**
 * /p/:uuid, the permanent public page of one feed post (also reached from the older /posts/:uuid).
 *  - Signed in: the post with reactions, comments, Share, Copy link and Save, if the server says you may see it.
 *  - Signed out: public posts only. Share and Copy link work; Like and Comment ask to sign in (and come back here).
 * Link-preview bots never run this page: the live web server gives them the API's Open Graph page (/og/p/{uuid}).
 */
@Component({
  selector: 'app-post-page',
  templateUrl: './post-page.component.html',
  styleUrls: ['./post-page.component.css']
})
export class PostPageComponent implements OnInit, OnDestroy {
  post: any = null;
  loading = true;
  /** 'missing': not found or not allowed; 'signin': a visitor asked for a post that is not public; 'error': network */
  state: 'ok' | 'missing' | 'signin' | 'error' = 'ok';
  deleting = false;
  readonly signedIn = PostShareService.signedIn();
  readonly role = sessionStorage.getItem('role');
  readonly privacyOf = privacyOf;
  readonly profileLink = profileLink;
  private uuid = '';
  private sub?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private shares: PostShareService,
    private actions: PostShareActions,
    private reactions: PostReactionByIdService,
    private posts: PostUploadImagesService,
    private alert: NotificationsService,
    private lightbox: ImageLightboxService,
    private dialog: MatDialog,
    private title: Title,
    private meta: Meta,
  ) { }

  ngOnInit(): void {
    this.sub = this.route.paramMap.subscribe(p => {
      this.uuid = p.get('uuid') || '';
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.title.setTitle('Nexsuz');
    this.meta.removeTag('name="description"');
  }

  get home(): string { return this.role ? `/${this.role}/home` : '/'; }
  get returnUrl(): string { return '/p/' + this.uuid; }

  /** a visitor tried to react or comment: sign in first, then come straight back to this post */
  signInFor(): void {
    this.router.navigate(['/signin'], { queryParams: { returnUrl: this.returnUrl } });
  }

  load(): void {
    this.loading = true;
    this.state = 'ok';
    const req$ = this.signedIn ? this.shares.get(this.uuid) : this.shares.getPublic(this.uuid);
    req$.subscribe({
      next: (res: any) => {
        this.loading = false;
        if (!res?.success || !res.data) { this.state = this.signedIn ? 'missing' : 'signin'; return; }
        this.post = this.format(res.data);
        this.setMeta();
      },
      error: (err) => {
        this.loading = false;
        this.post = null;
        if (err?.status === 404) { this.state = this.signedIn ? 'missing' : 'signin'; }
        else if (err?.status === 401) { this.state = 'signin'; }
        else { this.state = 'error'; }
      }
    });
  }

  private format(p: any): any {
    const media = (list: any[]) => (list || []).map((m: any) => ({ ...m, path_url: this.normalize(m.path_url) }));
    return {
      ...p,
      photo_pic: p.profile_pic || p.photo_pic,
      images: media(p.images), videos: media(p.videos),
      shared: p.shared?.available ? { ...p.shared, images: media(p.shared.images), videos: media(p.shared.videos) } : p.shared,
      reaction_summary: p.reaction_summary || emptySummary(),
      my_reaction: p.my_reaction ?? null,
      comments_count: p.comments_count ?? 0,
      shares_count: p.shares_count ?? 0,
      showComments: this.signedIn, expanded: false, reactBusy: false, saveBusy: false,
    };
  }

  private normalize(path: string): string {
    const p = (path || '').replace(/\\/g, '');
    if (/^https?:\/\//i.test(p)) { return p; }
    const origin = _url.replace(/\/api\/?$/, '');
    return origin + (p.startsWith('/') ? p : '/' + p);
  }

  /** the tab title and description (link previews themselves come from the API's Open Graph page) */
  private setMeta(): void {
    const who = this.post?.fullname || 'A member';
    const text = (this.post?.caption || this.post?.shared?.caption || '').replace(/\s+/g, ' ').trim();
    this.title.setTitle(`${who}${this.post?.is_repost ? ' shared a post' : ''} | Nexsuz`);
    this.meta.updateTag({ name: 'description', content: text ? text.slice(0, 200) : `A post by ${who} on Nexsuz` });
  }

  // ---------------------------------------------------------------- reactions (same rules as the feed)

  onReact(label: string): void { this.setReaction(label); }
  onUnreact(): void { this.setReaction(null); }

  private setReaction(next: string | null): void {
    const post = this.post;
    if (!post || post.reactBusy) { return; }
    const prevSummary = post.reaction_summary;
    const prevMine = post.my_reaction;
    post.reaction_summary = applyMyReaction({ ...(prevSummary || emptySummary()), mine: prevMine }, next);
    post.my_reaction = next;
    post.reactBusy = true;
    (next ? this.reactions.setReaction(post.id, next) : this.reactions.removeReaction(post.id)).subscribe({
      next: (res: any) => {
        post.reactBusy = false;
        if (res?.success && res.reactions) { post.reaction_summary = res.reactions; post.my_reaction = res.reactions.mine ?? null; }
      },
      error: (err) => {
        post.reactBusy = false;
        post.reaction_summary = prevSummary;
        post.my_reaction = prevMine;
        this.alert.toastrError(err?.error?.message || 'Your reaction could not be saved. Please try again.');
      }
    });
  }

  openReactions(): void {
    this.dialog.open(ReactionPostComponent, { width: '600px', data: this.post.id });
  }

  openImages(images: any[], index = 0): void {
    const items = (images || []).filter(i => i?.path_url)
      .map(i => ({ src: i.path_url as string, type: (i.posts_type === 'video' ? 'video' : 'image') as 'image' | 'video' }));
    if (items.length) { this.lightbox.open(items, index); }
  }

  // ---------------------------------------------------------------- share, copy, save

  share(): void {
    this.actions.openShare(this.post).subscribe(r => {
      if (r?.reposted) { this.post.shares_count = r.reposted.shares_count ?? this.post.shares_count + 1; }
    });
  }

  copyLink(): void { this.actions.copyLink(this.post); }
  toggleSave(): void { this.actions.toggleSave(this.post); }

  edit(): void {
    if (this.post.is_repost) {
      this.actions.openShare(this.post, 'edit').subscribe(r => {
        if (r?.updated) { Object.assign(this.post, { caption: r.updated.caption, status: r.updated.status }); this.setMeta(); }
      });
      return;
    }
    if (this.post.event) {
      this.dialog.open(CreateEventDialogComponent, { width: '640px', maxWidth: '96vw', disableClose: true, autoFocus: false, data: { event: this.post.event } })
        .afterClosed().subscribe((saved: any) => { if (saved) { Object.assign(this.post, { event: saved, caption: saved.title }); this.setMeta(); } });
      return;
    }
    this.dialog.open(PostUIComponent, { data: this.post, width: '600px', maxWidth: '96vw', disableClose: true, autoFocus: false })
      .afterClosed().subscribe((r: any) => { if (r?.post) { this.load(); } });
  }

  remove(): void {
    this.alert.popupWarning('', 'Are you sure you want to delete this post?').then((result: any) => {
      if (!result?.value) { return; }
      this.deleting = true;
      this.posts.deletePost(this.post.posts_uuid).subscribe({
        next: (res: any) => {
          this.deleting = false;
          if (res?.success) { this.alert.toastrSuccess(res.message || 'Post deleted.'); this.router.navigateByUrl(this.home); }
          else { this.alert.toastrError(res?.message || 'The post could not be deleted.'); }
        },
        error: (e: any) => { this.deleting = false; this.alert.toastrError(e?.error?.message || 'The post could not be deleted.'); }
      });
    });
  }
}
