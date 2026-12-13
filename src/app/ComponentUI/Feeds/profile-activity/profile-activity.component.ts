import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl } from '@angular/forms';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';

export interface ActivityItem {
  id: string;
  type: 'post' | 'share' | 'comment' | 'reaction' | 'profile' | 'connection' | 'job_application';
  sub: string | null;
  at: string;
  text: string;
  excerpt: string;
  extra: string | null;
  post_uuid: string | null;
  person: { code: number; fullname: string; photo_pic: string | null; profession?: string } | null;
  actor: { code: number; fullname: string; photo_pic: string | null } | null;
  own: boolean;
}

/**
 * Profile > Activity: search and filter pills over the member's activity. The server searches, filters, pages and
 * applies privacy; this component only asks and shows. "Posts" with no search keeps the existing post feed
 * (<app-private-post>, with its likes, comments and shares) exactly as it was.
 * The filter and search live in the address (?activity=&aq=), so coming back from a post or profile restores them.
 */
@Component({
  selector: 'app-profile-activity',
  templateUrl: './profile-activity.component.html',
  styleUrls: ['./profile-activity.component.css'],
})
export class ProfileActivityComponent implements OnInit, OnChanges, OnDestroy {
  @Input() code!: string | null;
  @Input() ownerPhoto?: string | null;
  @Input() shareUrl?: string | null;
  @Input() isOwner = false;

  readonly filters = [
    { key: 'all', label: 'All' },
    { key: 'posts', label: 'Posts' },
    { key: 'comments', label: 'Comments' },
    { key: 'reactions', label: 'Reactions' },
    { key: 'shares', label: 'Shares' },
    { key: 'profile', label: 'Profile updates' },
    { key: 'connections', label: 'Connections' },
    { key: 'jobs', label: 'Job applications', ownerOnly: true },
  ];

  filter = 'posts';
  search = new FormControl('');
  items: ActivityItem[] = [];
  loading = false;
  loadingMore = false;
  error = false;
  restricted = false;
  nextCursor: string | null = null;

  private load$ = new Subject<{ type: string; q: string }>();
  private subs = new Subscription();
  private moreSub?: Subscription;

  constructor(
    private profileService: ProfileService,
    private shared: SharedRoutinesService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  /** the existing post feed is shown for Posts without a search */
  get feedMode(): boolean { return this.filter === 'posts' && !this.term; }
  get term(): string { return (this.search.value || '').trim(); }
  get visibleFilters() { return this.filters.filter(f => !f.ownerOnly || this.isOwner); }

  ngOnInit(): void {
    const qp = this.route.snapshot?.queryParamMap;
    const wanted = qp?.get('activity') || 'posts';
    this.filter = this.filters.some(f => f.key === wanted) ? wanted : 'posts';
    this.search.setValue(qp?.get('aq') || '', { emitEvent: false });

    // one request at a time: a newer filter/search cancels the one still running
    this.subs.add(this.load$.pipe(
      tap(() => { this.moreSub?.unsubscribe(); this.loading = true; this.loadingMore = false; this.error = false; this.restricted = false; }),
      switchMap(({ type, q }) => this.profileService.getProfileActivity(this.code, type, q).pipe(
        map((res: any) => ({ ok: true, res })),
        catchError(err => of({ ok: false, res: err })),
      )),
    ).subscribe(({ ok, res }) => {
      this.loading = false;
      if (ok) { this.items = res?.data || []; this.nextCursor = res?.meta?.next_cursor || null; return; }
      this.items = []; this.nextCursor = null;
      if (res?.status === 403) { this.restricted = true; } else { this.error = true; }
    }));

    this.subs.add(this.search.valueChanges.pipe(
      map(v => (v || '').trim()),
      debounceTime(350),
      distinctUntilChanged(),
    ).subscribe(() => { this.remember(); this.reload(); }));

    this.reload();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // another profile opened in the same page: start over for that member
    if (changes['code'] && !changes['code'].firstChange) { this.items = []; this.reload(); }
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); this.moreSub?.unsubscribe(); }

  setFilter(key: string): void {
    if (key === this.filter) { return; }
    this.filter = key;
    this.remember();
    this.reload();
  }

  clear(): void { this.search.setValue(''); }

  reload(): void {
    if (this.feedMode || !this.code) { this.items = []; this.nextCursor = null; this.loading = false; return; }
    this.load$.next({ type: this.filter, q: this.term });
  }

  loadMore(): void {
    if (!this.nextCursor || this.loadingMore || this.loading) { return; }
    this.loadingMore = true;
    this.moreSub = this.profileService.getProfileActivity(this.code, this.filter, this.term, this.nextCursor).subscribe({
      next: (res: any) => {
        const seen = new Set(this.items.map(i => i.id));
        this.items = this.items.concat((res?.data || []).filter((i: ActivityItem) => !seen.has(i.id)));
        this.nextCursor = res?.meta?.next_cursor || null;
        this.loadingMore = false;
      },
      error: () => { this.loadingMore = false; this.error = true; },
    });
  }

  viewPost(item: ActivityItem): void {
    if (item.post_uuid) { this.router.navigate(['/p', item.post_uuid]); }
  }

  viewProfile(person: { code: number } | null, ev?: Event): void {
    ev?.stopPropagation();
    if (person?.code) { this.router.navigate(this.shared.getProfileRoute(String(person.code))); }
  }

  open(item: ActivityItem): void {
    if (item.post_uuid) { this.viewPost(item); } else if (item.person) { this.viewProfile(item.person); }
  }

  icon(item: ActivityItem): string {
    switch (item.type) {
      case 'post': return 'article';
      case 'share': return 'repeat';
      case 'comment': return item.sub === 'reply' ? 'reply' : 'chat_bubble';
      case 'reaction': return 'thumb_up';
      case 'profile': return item.sub === 'education' ? 'school' : item.sub === 'skill' ? 'bolt' : 'work';
      case 'connection': return 'group';
      case 'job_application': return 'work_outline';
      default: return 'dynamic_feed';
    }
  }

  ago(iso: string): string {
    const t = new Date(String(iso).replace(' ', 'T')).getTime();
    const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 60) { return 'Just now'; }
    const m = Math.floor(s / 60); if (m < 60) { return m + ' min ago'; }
    const h = Math.floor(m / 60); if (h < 24) { return h + ' h ago'; }
    const d = Math.floor(h / 24); return d < 7 ? d + ' d ago' : new Date(t).toLocaleDateString();
  }

  trackById(_: number, item: ActivityItem): string { return item.id; }

  private remember(): void {
    this.router.navigate([], {
      relativeTo: this.route, replaceUrl: true, queryParamsHandling: 'merge',
      queryParams: { activity: this.filter === 'posts' ? null : this.filter, aq: this.term || null },
    });
  }
}
