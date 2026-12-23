import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  ViewChild,
  ViewChildren,
  ElementRef,
  QueryList,
  Input,
  NgZone,
  ChangeDetectorRef
} from '@angular/core';

import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { normalizeTopic } from 'src/app/ComponentSharedUI/Public/post-topics';

import { EMPTY, Subject, fromEvent, interval } from 'rxjs';
import { catchError, debounceTime, filter, map, switchMap, takeUntil } from 'rxjs/operators';

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { ProfileService } from 'src/app/services/Profile/profile.service';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
import { PostUploadImagesService } from 'src/app/services/post-upload-images.service';
import { CommentService } from 'src/app/services/comment/comment.service';
import { ReactionEmojiService } from 'src/app/services/Reaction/reaction-emoji.service';
import { PostReactionByIdService } from 'src/app/services/Reaction/post-reaction-by-id.service';
import { ClientsService } from 'src/app/services/Networking/clients.service';
import { EchoService } from 'src/app/services/echo.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';

import { ImageLightboxService } from 'src/app/ComponentSharedUI/ImageLightbox/image-lightbox.service';
import { CommentModalUIComponent } from '../../Modal/comment-modal-ui/comment-modal-ui.component';
import { ReactionPostComponent } from 'src/app/ComponentSharedUI/ReactionEmoji/reaction-post/reaction-post.component';
import { PostUIComponent } from 'src/app/ComponentSharedUI/Public/post-ui/post-ui.component';
import { CreateEventDialogComponent } from 'src/app/ComponentSharedUI/Events/create-event-dialog/create-event-dialog.component';
import { FeedEvent, FeedEventService } from 'src/app/services/Feed/feed-event.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
import { _url } from 'src/global-variables';
import { ProfileImageService } from 'src/app/services/Profile/profile-image.service';
import { applyMyReaction, emptySummary } from 'src/app/ComponentSharedUI/Reactions/reaction-meta';
import { privacyOf } from 'src/app/ComponentSharedUI/Public/post-privacy';
import { profileLink } from 'src/app/ComponentSharedUI/Public/profile-link';
import { PostShareActions } from 'src/app/ComponentSharedUI/Public/post-share-dialog/post-share-dialog.component';

interface Reaction {
  emoji: string;
  label: string;
}

@Component({
  selector: 'app-public-post',
  templateUrl: './public-post.component.html',
  styleUrls: ['./public-post.component.css']
})
export class PublicPostComponent implements OnInit, AfterViewInit, OnDestroy {
  showPopup(arg0: any) {
    throw new Error('Method not implemented.');
  }
  hidePopup(arg0: any) {
    throw new Error('Method not implemented.');
  }

  @Input() posts: any[] = [];

  postReactions: any = {};
  userReactions: any = {};
  isPopupVisible: any = {};

  /** new posts that wait behind the "new posts" button while the reader is further down */
  newPostsQueue: any[] = [];
  get newPostsAvailable(): boolean { return this.newPostsQueue.length > 0; }

  private destroy$ = new Subject<void>();
  private observer?: IntersectionObserver;
  public sharedRoutinesService: SharedRoutinesService;
  reaction = [
    { emoji: '👍', label: 'Like' },
    { emoji: '❤️', label: 'Love' },
    { emoji: '😂', label: 'Haha' },
    { emoji: '😮', label: 'Wow' },
    { emoji: '😢', label: 'Sad' },
    { emoji: '😡', label: 'Angry' }
  ];

  hovered: any;

  constructor(
    private postService: PostUploadImagesService,
    private reactionService: ReactionEmojiService,
    private reactionByIdService: PostReactionByIdService,
    private commentService: CommentService,
    private echoService: EchoService,
    private dialog: MatDialog,
    private sanitizer: DomSanitizer,
    private postDataservices: PostUploadImagesService,
    private alert: NotificationsService,
    private profileImages: ProfileImageService,
    private lightbox: ImageLightboxService,
    private shareActions: PostShareActions,
    private route: ActivatedRoute,
    private router: Router,
    private feedEvents: FeedEventService,
    private zone: NgZone,
    private host: ElementRef<HTMLElement>
  ) { }

  hoverVisible = false;
  hoveredPostId: number | null = null;
  hoveredReactions2: any[] = [];
  hoverPosition = { x: 0, y: 0 };


  ngOnInit(): void {
    // the user's own posts show a new / removed profile photo at once
    this.profileImages.photo$.pipe(takeUntil(this.destroy$)).subscribe(url => {
      if (url === undefined) { return; }
      this.posts = this.posts.map(p => p.is_owner ? { ...p, photo_pic: url } : p);
    });
    // the feed, or the posts about one topic (?topic=): reloads whenever the topic in the address changes
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const topic = normalizeTopic(params.get('topic') || '');
      if (topic === this.topic && this.loadSeq > 0) { return; }
      this.topic = topic;
      this.newPostsQueue = [];
      this.loadPosts();
    });
    this.listenRealtime();
    // a new event from the composer is a post: show it at once
    this.feedEvents.created$.pipe(takeUntil(this.destroy$)).subscribe(() => this.loadPosts(true));
  }

  /** back to the full feed */
  clearTopic(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { topic: null }, queryParamsHandling: 'merge' });
  }

  ngAfterViewInit(): void {
    this.setupVideoObserver();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.observer?.disconnect();
  }

  // ================= LOAD POSTS =================
  isLoadingPosts = false;
  loadingMore = false;
  loadError = '';
  hasMore = false;
  private readonly perPage = 10;

  /** ?topic=Leadership (a topic clicked under a post): the feed shows the posts about it */
  topic = '';
  private loadSeq = 0;

  loadPosts(silent = false): void {
    this.loadError = '';
    if (!silent) { this.isLoadingPosts = true; }
    const seq = ++this.loadSeq;   // switching topics quickly: an older answer never replaces a newer one

    this.postService.getFeed(1, this.perPage, this.topic).subscribe({
      next: (res: any) => {
        if (seq !== this.loadSeq) { return; }
        this.isLoadingPosts = false;
        if (!res?.success) {
          this.loadError = res?.message || 'We could not load your feed.';
          return;
        }
        this.posts = this.mapPosts(res.data);
        this.newPostsQueue = [];
        this.tooManyNew = false;
        this.newestAt = '';
        this.noteNewest(res.data);
        this.hasMore = (res.data || []).length >= this.perPage;
      },
      error: (err) => {
        if (seq !== this.loadSeq) { return; }
        this.isLoadingPosts = false;
        this.loadError = err?.error?.message || 'We could not load your feed. Please check your connection.';
      }
    });
  }

  loadMore(): void {
    if (this.loadingMore) { return; }
    this.loadingMore = true;

    const seq = this.loadSeq;
    // counted from what is loaded: new posts on top push the older ones further down the server's list
    const page = Math.max(2, Math.floor((this.posts.length + this.newPostsQueue.length) / this.perPage) + 1);
    this.postService.getFeed(page, this.perPage, this.topic).subscribe({
      next: (res: any) => {
        this.loadingMore = false;
        if (seq !== this.loadSeq) { return; }   // the topic changed meanwhile
        if (!res?.success) { return; }
        this.posts = [...this.posts, ...this.mapPosts(this.unknown(res.data))];
        this.hasMore = (res.data || []).length >= this.perPage;
      },
      error: () => {
        this.loadingMore = false;
        this.alert.toastrError('Could not load more posts.');
      }
    });
  }

  private mapPosts(rows: any[]): any[] {
    const mapped = (rows || []).map((p: any) => this.formatPost(p));
    return mapped;   // reaction_summary, my_reaction and comments_count come with each post
  }

  formatPost(post: any) {
    const media = (list: any[]) => (list || []).map((m: any) => ({ ...m, path_url: this.normalize(m.path_url) }));
    return {
      ...post,
      shared: post.shared?.available ? { ...post.shared, images: media(post.shared.images), videos: media(post.shared.videos) } : post.shared,
      shares_count: post.shares_count ?? 0,
      saved: !!post.saved,
      saveBusy: false,
      photo_pic: post.profile_pic || post.photo_pic,
      expanded: false,
      showComments: false,
      my_reaction: post.my_reaction ?? null,
      reaction_summary: post.reaction_summary || emptySummary(),
      comments_count: post.comments_count ?? 0,
      reactBusy: false,
      images: (post.images || []).map((i: any) => ({
        ...i,
        path_url: this.normalize(i.path_url)
      })),
      videos: (post.videos || []).map((v: any) => ({
        ...v,
        path_url: this.normalize(v.path_url)
      }))
    };
  }

  /** The API returns absolute media URLs; only a relative path is prefixed with the API origin. */
  normalize(path: string): string {
    const p = (path || '').replace(/\\/g, '');
    if (/^https?:\/\//i.test(p)) { return p; }
    const origin = _url.replace(/\/api\/?$/, '');
    return origin + (p.startsWith('/') ? p : '/' + p);
  }

  // ================= REALTIME =================
  // The live signal only says "something was published" (never what, or by whom), so the API is asked what THIS viewer
  // may see. Without the live connection the same question is asked every 30 seconds while the page is visible.
  private readonly pollMs = 30000;
  private readonly maxNew = 20;             // the API's limit for one answer
  private readonly check$ = new Subject<void>();
  private newestAt = '';                    // created_at of the newest post known here, exactly as the server wrote it
  tooManyNew = false;               // more new posts than one answer holds: showing them reloads the feed
  private showMine = false;                 // the composer was just used: my own post shows at once

  listenRealtime(): void {
    this.check$.pipe(
      debounceTime(400),                    // several posts at once: one request
      filter(() => !this.topic && !this.isLoadingPosts && !this.loadError),
      switchMap(() => {
        const seq = this.loadSeq;
        const call$ = this.newestAt ? this.postService.getNewPosts(this.newestAt) : this.postService.getFeed(1, this.perPage, '');
        return call$.pipe(map((res: any) => ({ res, seq })), catchError(() => EMPTY));   // quietly: the next check tries again
      }),
      takeUntil(this.destroy$)
    ).subscribe(({ res, seq }) => {
      if (seq === this.loadSeq && res?.success) { this.receive(res.data || []); }
    });

    this.echoService.newPost$.pipe(takeUntil(this.destroy$)).subscribe(() => this.check$.next());
    interval(this.pollMs).pipe(takeUntil(this.destroy$)).subscribe(() => { if (!document.hidden) { this.check$.next(); } });
    fromEvent(document, 'visibilitychange').pipe(takeUntil(this.destroy$)).subscribe(() => { if (!document.hidden) { this.check$.next(); } });

    // back at the top: the waiting posts appear by themselves (scrolling itself never re-renders the page)
    this.zone.runOutsideAngular(() => fromEvent(document, 'scroll', { capture: true, passive: true } as any)
      .pipe(filter(() => this.newPostsAvailable && this.canShowNow()), takeUntil(this.destroy$))
      .subscribe(() => this.zone.run(() => this.addNewPosts())));
  }

  /** after my own post: look now, and show it wherever I am on the page */
  checkMyNewPost(): void {
    this.showMine = true;
    this.check$.next();
  }

  private receive(rows: any[]): void {
    this.tooManyNew = this.tooManyNew || (!!this.newestAt && rows.length >= this.maxNew);
    const fresh = this.mapPosts(this.unknown(rows));
    this.noteNewest(rows);
    this.newPostsQueue = [...fresh, ...this.newPostsQueue];

    const mine = this.showMine && this.newPostsQueue.some(p => p.is_owner);
    this.showMine = false;
    if (!this.newPostsAvailable) { return; }
    if (mine) { this.showNewPosts(); }
    else if (this.canShowNow()) { this.addNewPosts(); }
  }

  /** the "new posts" button: show them and go to the top */
  showNewPosts(): void {
    this.addNewPosts();
    this.scroller()?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private addNewPosts(): void {
    if (this.tooManyNew) { this.loadPosts(true); return; }
    this.posts = [...this.newPostsQueue, ...this.posts.filter(p => !this.newPostsQueue.some(n => n.id === p.id))];
    this.newPostsQueue = [];
  }

  /** at the top of the page and not writing a comment: adding posts does not move what is being read or typed */
  private canShowNow(): boolean {
    const active = document.activeElement as HTMLElement | null;
    const writing = !!active && this.host.nativeElement.contains(active) && (/^(TEXTAREA|INPUT)$/.test(active.tagName) || active.isContentEditable);
    return !writing && (this.scroller()?.scrollTop ?? 0) < 150;
  }

  /** the app shell scrolls .page-content, not the window */
  private scroller(): HTMLElement | null {
    return (this.host.nativeElement.closest('.page-content') as HTMLElement | null) || (document.scrollingElement as HTMLElement | null);
  }

  private unknown(rows: any[]): any[] {
    const known = new Set([...this.posts, ...this.newPostsQueue].map(p => p.id));
    return (rows || []).filter(p => !known.has(p.id));
  }

  private noteNewest(rows: any[]): void {
    for (const p of rows || []) { if (p.created_at && p.created_at > this.newestAt) { this.newestAt = p.created_at; } }
  }

  // ================= REACTIONS =================
  loadReactions(postId: number): void {
    this.reactionService.getReactionByPostId(postId)
      .subscribe((res: any) => {

        const reactions = (res?.react || []).map((r: any) => ({
          ...r,
          emoji: this.getEmoji(r.reaction)
        }));

        const total = reactions.reduce((s: number, r: any) => s + (r.count || 0), 0);

        this.postReactions[postId] = { reactions, totalCount: total };
      });
  }

  // ================= REACTIONS (Facebook style) =================
  /** icon + label + hint for a post's visibility (Public / Friends / Private) */
  readonly privacyOf = privacyOf;
  readonly profileLink = profileLink;

  onReact(post: any, label: string): void { this.setPostReaction(post, label); }
  onUnreact(post: any): void { this.setPostReaction(post, null); }

  /**
   * One reaction per user per post. The counts move at once; the database's own summary then replaces
   * them, and a failed request puts everything back.
   */
  private setPostReaction(post: any, next: string | null): void {
    if (post.reactBusy) { return; }

    const previousSummary = post.reaction_summary;
    const previousMine = post.my_reaction;

    post.reaction_summary = applyMyReaction({ ...(previousSummary || emptySummary()), mine: previousMine }, next);
    post.my_reaction = next;
    post.reactBusy = true;

    const call$ = next
      ? this.reactionByIdService.setReaction(post.id, next)
      : this.reactionByIdService.removeReaction(post.id);

    call$.subscribe({
      next: (res: any) => {
        post.reactBusy = false;
        if (res?.success && res.reactions) {
          post.reaction_summary = res.reactions;
          post.my_reaction = res.reactions.mine ?? null;
        }
      },
      error: (err) => {
        post.reactBusy = false;
        post.reaction_summary = previousSummary;
        post.my_reaction = previousMine;
        this.alert.toastrError(err?.error?.message || 'Your reaction could not be saved. Please try again.');
      }
    });
  }

  toggleComments(post: any): void {
    post.showComments = !post.showComments;
  }

  getEmoji(label: string): string {
    return {
      Like: '👍',
      Love: '❤️',
      Haha: '😂',
      Wow: '😮',
      Sad: '😢',
      Angry: '😡'
    }[label] || '👍';
  }

  // ================= COMMENTS =================
  addComment(post: any) {
    const text = post.newComment?.trim();
    if (!text) return;

    this.commentService.postComment(post.posts_uuid, { comment: text })
      .subscribe(() => post.newComment = '');
  }

  // ================= MODALS =================
  /** Picture viewer: centred, fixed to the viewport, never larger than the screen (see ImageLightboxComponent). */
  openImages(images: any[], startIndex = 0) {
    const items = (images || [])
      .filter(i => i?.path_url)
      .map(i => ({ src: i.path_url as string, type: (i.posts_type === 'video' ? 'video' : 'image') as 'image' | 'video' }));
    if (items.length) { this.lightbox.open(items, startIndex); }
  }

  openComments(post: any) {
    this.dialog.open(CommentModalUIComponent, {
      width: '800px',
      maxWidth: '96vw',
      data: post
    }).afterClosed().subscribe(() => this.loadPosts(true));
  }

  openReactions(postId: number) {
    this.dialog.open(ReactionPostComponent, {
      width: '600px',
      data: postId
    });
  }

  // ================= VIDEO AUTOPLAY =================
  @ViewChildren('videoEl') videoElements!: QueryList<ElementRef>;

  setupVideoObserver() {
    this.observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target as HTMLVideoElement;

        if (entry.isIntersecting) video.play().catch(() => { });
        else video.pause();
      });
    }, { threshold: 0.6 });

    setTimeout(() => {
      this.videoElements.forEach(v =>
        this.observer?.observe(v.nativeElement)
      );
    }, 300);
  }


  // ================= SHARING =================
  /** Share popup: Share to Feed (repost), Copy link and the other sites. A new repost goes to the top of the feed. */
  share(post: any): void {
    this.shareActions.openShare(post).subscribe(r => {
      if (!r?.reposted) { return; }
      const fresh = this.formatPost(r.reposted);
      const root = fresh.shared?.id;
      // every card of the same original shows the new share count
      this.posts = [fresh, ...this.posts.filter(p => p.id !== fresh.id).map(p =>
        root && (p.id === root || p.shared?.id === root) ? { ...p, shares_count: fresh.shares_count } : p)];
    });
  }

  copyLink(post: any): void { this.shareActions.copyLink(post); }
  toggleSave(post: any): void { this.shareActions.toggleSave(post); }

  onEditPost(post: any) {
    // a repost only has my message and its privacy: edited in the share composer, not the post composer
    if (post.is_repost) {
      this.shareActions.openShare(post, 'edit').subscribe(r => {
        if (r?.updated) { Object.assign(post, { caption: r.updated.caption, status: r.updated.status, updated_at: r.updated.updated_at, expanded: false }); }
      });
      return;
    }
    // an event post is edited in the event form; the card updates in place
    if (post.event) {
      this.dialog.open(CreateEventDialogComponent, { width: '640px', maxWidth: '96vw', disableClose: true, autoFocus: false, data: { event: post.event } })
        .afterClosed().subscribe((saved: FeedEvent | undefined) => {
          if (saved) { Object.assign(post, { event: saved, caption: saved.title }); this.posts = [...this.posts]; }
        });
      return;
    }
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = true;
    dialogConfig.autoFocus = false;
    dialogConfig.width = '600px';
    dialogConfig.maxWidth = '96vw';
    dialogConfig.data = post;
    const dialogRef = this.dialog.open(PostUIComponent, dialogConfig);

    // Cancel closes with false: nothing changes and nothing is reloaded.
    // A save closes with the updated post, which replaces the old one in place (no refresh needed).
    dialogRef.afterClosed().subscribe((result: any) => {
      if (result?.post) {
        this.applyEditedPost(result.post);
      }
    });
  }

  /** Swap the edited post's fields into the feed; likes, comments, owner flag and position are kept. */
  private applyEditedPost(updated: any): void {
    const index = this.posts.findIndex(p => p.id === updated.id);
    if (index < 0) { return; }
    const fresh = this.formatPost(updated);
    this.posts[index] = {
      ...this.posts[index],
      caption: fresh.caption,
      status: fresh.status,
      updated_at: fresh.updated_at,
      images: fresh.images,
      videos: fresh.videos,
      topics: fresh.topics ?? [],
      expanded: false
    };
    this.posts = [...this.posts];   // new array reference so the list re-renders immediately
  }


  isLoading: boolean = false;
  onDelete(post: any): void {
    this.alert.popupWarning("", "Are you sure you want to delete this post?").then((result: any) => {
      if (result?.value) {
        this.isLoading = true;
        this.postDataservices.deletePost(post.posts_uuid).subscribe({
          next: (res: any) => {
            if (res.success === true) {
              this.alert.toastrSuccess(res.message);
            } else {
              this.alert.toastrError(res.message);
            }
            this.loadPosts();
            this.isLoading = false;
          },
          error: (error: any) => {
            this.alert.toastrError(error.error?.message || "An error occurred while deleting the post.");
            this.isLoading = false;
          }
        });
      }
    });
  }


}