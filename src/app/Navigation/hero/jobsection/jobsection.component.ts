import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { PublicJobFilters, PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { AuthService } from 'src/app/services/auth.service';
import { JobListService } from 'src/app/services/Jobs/job-list.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
import { JobPostingService } from 'src/app/services/Jobs/job-posting.service';
import { ImagesService } from 'src/app/services/images/images.service';
import { SearchService } from 'src/app/services/search.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { SearchHistoryService } from 'src/app/services/Search/search-history.service';

export interface RecentSearch { id: number; keyword: string; category: string; searched_at: string }

interface Job {
  job_id?: number;
  transNo: string;
  slug?: string;
  job_name: string;
  job_position: string;
  company?: string | null;
  location: string;
  currency?: string;
  min_salary?: number;
  max_salary?: number;
  salary_period?: string | null;
  work_type: string;
  employment_type?: string | null;
  experience_level?: string | null;
  created_at?: string | null;
  typeClass: string;
  image: string;
}

/** the job board filters; empty values are not sent */
interface JobFilters {
  employment_type: string;
  work_type: string;
  experience_level: string;
  min_salary: number | null;
  posted: number | null;
}

interface Person {
  code: number;
  role_code: string;
  status: string;
  fullname: string;
  skills: string;
  profession: string;
  image: string;
  isOnline: boolean;
  cover?: string | null;
  follow_status?: string;
  follow_id?: number | null;
}

type SearchType = 'jobs' | 'people';

@Component({
  selector: 'app-jobsection',
  templateUrl: './jobsection.component.html',
  styleUrls: ['./jobsection.component.scss']
})
export class JobsectionComponent implements OnInit, OnDestroy {
  searchText = '';
  searchType: SearchType = 'jobs';
  searchPlaceholder = 'Job title, keyword or company';
  isLoading = false;
  isLoadingMore = false;

  jobs: Job[] = [];
  filteredJobs: Job[] = [];
  currentPage = 1;
  lastPage = 1;
  hasMore = false;
  totalJobs = 0;

  /** job board search: keyword + location + filters, all applied by the API (GET public/jobs) */
  locationText = '';
  filters: JobFilters = { employment_type: '', work_type: '', experience_level: '', min_salary: null, posted: null };
  filterOptions: PublicJobFilters = { employment_type: [], work_type: [], experience_level: [] };
  showFilters = false;
  readonly salaryOptions = [10000, 20000, 30000, 50000, 80000, 100000];
  readonly postedOptions = [{ v: 1, l: 'Last 24 hours' }, { v: 3, l: 'Last 3 days' }, { v: 7, l: 'Last 7 days' }, { v: 14, l: 'Last 14 days' }, { v: 30, l: 'Last 30 days' }];
  private jobSearch$ = new Subject<void>();
  private jobSearchSub?: Subscription;
  private jobRequestSeq = 0;
  /** the keyword the list on screen was loaded for; a debounced keyup with the same text asks nothing */
  private loadedSearchText: string | null = null;
  readonly jobsPerPage = 12;
  readonly postedAgo = PublicJobsService.postedAgo;

  onlinePeople: Person[] = [];
  offlinePeople: Person[] = [];
  filteredOnlinePeople: Person[] = [];
  filteredOfflinePeople: Person[] = [];

  readonly peoplePerPage = 10;
  peoplePage = 1;
  peopleOnlineHasMore = false;
  peopleOfflineHasMore = false;

  code: any;
  currentUserCode: any;
  placeholderImg = 'assets/images/logo2.png';

  constructor(
   
    private peopleService: SearchService,
    private route: ActivatedRoute,
    private authService: AuthService,
    private router: Router,
    private sharedService: ImagesService,
    private sharedRoutineService: SharedRoutinesService,
     private jobServices: JobListService,
    private alert: NotificationsService,
    private profile: ProfileService,
    private postings: JobPostingService,
    private publicJobs: PublicJobsService,
    private searchHistory: SearchHistoryService,
  ) { }

  // ---- recent searches (signed-in users only; stored by the API per account) ----
  recentSearches: RecentSearch[] = [];
  recentLoading = false;
  recentError = false;
  private recentLoaded = false;
  private removing = new Set<number>();
  private historySub = new Subscription();

  ngOnDestroy(): void {
    this.jobSearchSub?.unsubscribe();
    this.historySub.unsubscribe();
  }

  ngOnInit(): void {
    // typing in the job search asks the API once the person pauses
    this.jobSearchSub = this.jobSearch$.pipe(debounceTime(400)).subscribe(() => {
      if (this.searchText.trim() !== this.loadedSearchText) { this.getActiveJobsByCode(1); }
    });
    this.currentUserCode = this.authService.getAuthCode();
    this.code = this.route.snapshot.paramMap.get('code') || window.location.href.split('/').pop() || '';
    this.getActiveJobsByCode();
    this.loadOwnJobs();
    this.loadRecentSearches();

    // arrived from sign in via "People": open the people view straight away
    if (this.route.snapshot.queryParamMap.get('type') === 'people' && this.isLoggedIn) {
      this.setSearchType('people');
    }
  }

  /** People are only for signed-in users; guests are sent to sign in */
  get isLoggedIn(): boolean { return this.authService.isLoggedIn(); }

  setSearchType(type: SearchType): void {
    if (type === 'people' && !this.isLoggedIn) {
      this.router.navigate(['/signin'], { queryParams: { view: 'people' } });   // after signing in, come back to the people
      return;
    }
    this.searchType = type;
    this.searchText = '';

    if (type === 'people') {
      this.searchPlaceholder = 'Search people, names, skills...';
      if (this.onlinePeople.length === 0 && this.offlinePeople.length === 0) {
        this.peoplePage = 1;
        this.getActivePeopleByCode('', 1);
      } else {
        this.filteredOnlinePeople = [...this.onlinePeople];
        this.filteredOfflinePeople = [...this.offlinePeople];
      }
    } else {
      this.searchPlaceholder = 'Job title, keyword or company';
      this.getActiveJobsByCode(1);
    }
  }

  /** one page of the public job board for the current keyword, location and filters (page 1 replaces the list) */
  async getActiveJobsByCode(page: number = 1): Promise<void> {
    const seq = ++this.jobRequestSeq;   // a slower, older search must never overwrite a newer one
    try {
      page === 1 ? (this.isLoading = true) : (this.isLoadingMore = true);
      const q = this.searchType === 'jobs' ? this.searchText.trim() : '';
      if (page === 1) { this.loadedSearchText = q; }
      const res = await firstValueFrom(this.publicJobs.list({
        q,
        location: this.locationText,
        ...this.filters,
        page,
        per_page: this.jobsPerPage,
      }));
      if (seq !== this.jobRequestSeq) { return; }

      if (res?.success) {
        const mapped: Job[] = res.data.data.map((job: any) => this.mapJob(job));
        if (page === 1) {
          this.jobs = mapped;
        } else {
          // a job posted while browsing shifts the pages by one: never show the same card twice
          const seen = new Set(this.jobs.map(j => j.transNo));
          this.jobs = [...this.jobs, ...mapped.filter(j => !seen.has(j.transNo))];
        }
        this.filteredJobs = this.jobs;
        const meta = res.meta ?? res.data;
        this.currentPage = meta.current_page;
        this.lastPage = meta.last_page;
        this.hasMore = res.meta ? res.meta.has_more : !!res.data.next_page_url;
        this.totalJobs = meta.total ?? this.jobs.length;
        if (res.filters) { this.filterOptions = res.filters; }
      }
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      if (seq === this.jobRequestSeq) {
        this.isLoading = false;
        this.isLoadingMore = false;
      }
    }
  }

  get activeFilterCount(): number {
    const f = this.filters;
    return [f.employment_type, f.work_type, f.experience_level, f.min_salary, f.posted].filter(v => v !== '' && v !== null).length
      + (this.locationText.trim() ? 1 : 0);
  }

  applyJobFilters(): void { this.getActiveJobsByCode(1); }

  clearJobFilters(): void {
    this.filters = { employment_type: '', work_type: '', experience_level: '', min_salary: null, posted: null };
    this.locationText = '';
    this.getActiveJobsByCode(1);
  }

  /** keeps existing cards in place when the next page is appended */
  trackByJob(_: number, job: Job): string { return job.transNo; }

  /** the public, shareable job page */
  jobLink(job: Job): any[] | null { return job.slug ? ['/jobs', job.slug] : null; }

  async getActivePeopleByCode(query: string = '', page: number = 1): Promise<void> {
    try {
      page === 1 ? (this.isLoading = true) : (this.isLoadingMore = true);

      const res = this.authService.isLoggedIn()
        ? await firstValueFrom(this.peopleService.searchUsers(query, page, this.peoplePerPage))
        : await firstValueFrom(this.peopleService.searchUsersBypublic(query, page, this.peoplePerPage));

      if (res?.success) {
        const mappedOnline = (res.online ?? []).map((p: any) => this.mapPerson(p));
        const mappedOffline = (res.offline ?? []).map((p: any) => this.mapPerson(p));

        this.onlinePeople = page === 1 ? mappedOnline : [...this.onlinePeople, ...mappedOnline];
        this.offlinePeople = page === 1 ? mappedOffline : [...this.offlinePeople, ...mappedOffline];

        this.filteredOnlinePeople = [...this.onlinePeople];
        this.filteredOfflinePeople = [...this.offlinePeople];

        this.peoplePage = res.meta?.current_page ?? page;
        this.peopleOnlineHasMore = !!res.meta?.online_has_more;
        this.peopleOfflineHasMore = !!res.meta?.offline_has_more;
      }
    } catch (error) {
      console.error('Error fetching people:', error);
    } finally {
      this.isLoading = false;
      this.isLoadingMore = false;
    }
  }

  loadMore(): void {
    if (this.isLoading || this.isLoadingMore) return;

    if (this.searchType === 'jobs') {
      if (!this.hasMore) return;
      this.getActiveJobsByCode(this.currentPage + 1);
    } else {
      if (!this.peopleHasMore) return;
      this.getActivePeopleByCode(this.searchText.trim(), this.peoplePage + 1);
    }
  }

  get peopleHasMore(): boolean {
    return this.peopleOnlineHasMore || this.peopleOfflineHasMore;
  }

  onSearch(): void {
    const keyword = (this.searchText ?? '').trim().toLowerCase();

    if (this.searchType === 'jobs') {
      // searched by the API over every open job, not only the pages loaded so far
      this.jobSearch$.next();
      return;
    }

    this.filteredOnlinePeople = !keyword
      ? [...this.onlinePeople]
      : this.onlinePeople.filter(p =>
        p.fullname?.toLowerCase().includes(keyword) ||
        p.skills?.toLowerCase().includes(keyword)
      );

    this.filteredOfflinePeople = !keyword
      ? [...this.offlinePeople]
      : this.offlinePeople.filter(p =>
        p.fullname?.toLowerCase().includes(keyword) ||
        p.skills?.toLowerCase().includes(keyword)
      );
  }

  onEnter(): void {
    this.submitSearch();
  }

  /** a submitted search (Enter, Find jobs, or a recent search): run it, then add it to the recent searches */
  async submitSearch(): Promise<void> {
    const keyword = this.searchText.trim();
    const category = this.searchType;
    if (category === 'people') {
      this.peoplePage = 1;
      await this.getActivePeopleByCode(keyword, 1);
    } else {
      await this.getActiveJobsByCode(1);
    }
    // only if the person did not change the search meanwhile
    if (keyword && this.searchText.trim() === keyword && this.searchType === category) { this.recordSearch(keyword, category); }
  }

  loadRecentSearches(): void {
    if (!this.isLoggedIn || this.recentLoading) { return; }
    this.recentLoading = true;
    this.recentError = false;
    this.historySub.add(this.searchHistory.getRecentSearches(10).subscribe({
      next: (res: any) => { this.recentSearches = res?.data || []; this.recentLoaded = true; this.recentLoading = false; },
      error: () => { this.recentError = true; this.recentLoading = false; },
    }));
  }

  private recordSearch(keyword: string, category: string): void {
    if (!this.isLoggedIn) { return; }
    // the answer is the new latest-10 list: no second request
    this.historySub.add(this.searchHistory.recordSearch(keyword, category).subscribe({
      next: (res: any) => { if (Array.isArray(res?.data)) { this.recentSearches = res.data; this.recentLoaded = true; this.recentError = false; } },
      error: () => { /* the search itself worked; history is best effort */ },
    }));
  }

  /** shown under the search box while nothing is typed */
  get showRecent(): boolean {
    return this.isLoggedIn && !this.searchText.trim() && (this.recentLoaded || this.recentLoading || this.recentError);
  }

  repeatSearch(item: RecentSearch): void {
    const type: SearchType = item.category === 'people' ? 'people' : 'jobs';
    if (type !== this.searchType) {
      this.searchType = type;
      this.searchPlaceholder = type === 'people' ? 'Search people, names, skills...' : 'Job title, keyword or company';
    }
    this.searchText = item.keyword;
    this.submitSearch();
  }

  removeRecent(item: RecentSearch, ev?: Event): void {
    ev?.stopPropagation();
    if (this.removing.has(item.id)) { return; }
    this.removing.add(item.id);
    const before = this.recentSearches;
    this.recentSearches = before.filter(r => r.id !== item.id);
    this.historySub.add(this.searchHistory.removeRecentSearch(item.id).subscribe({
      next: () => this.removing.delete(item.id),
      error: (err: any) => {
        this.removing.delete(item.id);
        if (err?.status !== 404) { this.recentSearches = before; this.alert.toastrError('Could not remove this search.'); }
      },
    }));
  }

  clearRecent(): void {
    if (!this.recentSearches.length) { return; }
    this.alert.popupWarning('', 'Clear all your recent searches?').then((res: any) => {
      if (!res?.value) { return; }
      this.historySub.add(this.searchHistory.clearRecentSearches().subscribe({
        next: () => { this.recentSearches = []; },
        error: () => this.alert.toastrError('Could not clear your recent searches.'),
      }));
    });
  }

  categoryLabel(c: string): string {
    return ({ people: 'People', jobs: 'Jobs', companies: 'Companies', posts: 'Posts', skills: 'Skills' } as any)[c] || 'Search';
  }

  ago(iso: string): string {
    const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) { return 'Just now'; }
    const m = Math.floor(s / 60); if (m < 60) { return m + ' min ago'; }
    const h = Math.floor(m / 60); if (h < 24) { return h + ' h ago'; }
    const d = Math.floor(h / 24); return d < 7 ? d + ' d ago' : new Date(iso).toLocaleDateString();
  }

  trackByRecent(_: number, r: RecentSearch): number { return r.id; }

  clearSearch(): void {
    this.searchText = '';

    if (this.searchType === 'jobs') {
      this.getActiveJobsByCode(1);
    } else {
      this.peoplePage = 1;
      this.getActivePeopleByCode('', 1);
    }
  }

  selectJob(job: Job): void {
    const role = this.authService.isLoggedIn() ? sessionStorage.getItem('role') : null;
    // visitors read the full job on its public page; no account needed
    if (!role) {
      if (job.slug) { this.router.navigate(['/jobs', job.slug]); }
      return;
    }

    this.router.navigate([`${role}/recommended-jobs`, job.transNo], {
      queryParams: { jobName: job.job_name ?? '' }
    });
  }

  /** profile link for the card (guests have none, so the card does nothing for them) */
  profileLink(person: Person): any[] | null {
    const role = this.authService.isLoggedIn() ? sessionStorage.getItem('role') : null;
    return role ? ['/' + role, 'profile', person.code] : null;
  }

  selectPerson(person: Person): void {
    const role = this.authService.isLoggedIn() ? sessionStorage.getItem('role') : null;
    if (!role) return;

    this.router.navigate([`${role}/profile`, person.code]);
  }

  /** a signed-in recruiter (the public landing page uses this component too) */
  get isRecruiter(): boolean { return this.authService.isLoggedIn() && sessionStorage.getItem('role') === 'DEF-CLIENT'; }

  /** the recruiter's own vacancies; the public job list does not say who posted each job */
  private ownJobs = new Set<string>();

  private loadOwnJobs(): void {
    if (!this.isRecruiter) { return; }
    this.postings.getJobPosting().subscribe({
      next: (res: any) => this.ownJobs = new Set((res?.jobs || []).map((j: any) => String(j.transNo))),
      error: () => this.alert.toastrError('Could not load your vacancies, so Manage Job is not available.')
    });
  }

  canManage(job: Job): boolean { return this.isRecruiter && this.ownJobs.has(String(job.transNo)); }

  /** opens the vacancy in the editor */
  manageJob(job: Job): void {
    this.router.navigate(['/DEF-CLIENT/posting-job'], { queryParams: { job: job.transNo } });
  }

  openJobApply(job: Job): void {
    const transNo = job.transNo;

    // one entry point for every visitor: /jobs/:slug/apply sends guests to Job Seeker registration (and back),
    // job seekers to the form, and tells employers / admins they can't apply
    if (job.slug) {
      this.router.navigate(['/jobs', job.slug, 'apply']);
      return;
    }

    if (this.authService.isLoggedIn()) {
      const role = sessionStorage.getItem('role');
      this.router.navigate([`/${role}/apply-job`, transNo]);
    } else {
      this.router.navigate(['/signin'], { queryParams: { applyTransNo: transNo } });
    }
  }

  openJobApplyxx(job: Job): void {
    this.router.navigate(
      [...this.sharedRoutineService.getApplyJobRoute(), job.transNo],
      { queryParams: { code: this.currentUserCode } }
    );
  }

  formatSalary(job: Job): string {
    return PublicJobsService.salary({ currency: job.currency ?? null, min_salary: job.min_salary ?? null,
      max_salary: job.max_salary ?? null, salary_period: job.salary_period ?? null }) || 'Salary not specified';
  }

  private mapJob(job: any): Job {
    return {
      ...job,
      job_name: job.job_name ?? 'Untitled Job',
      location: job.location ?? 'Not specified',
      work_type: job.work_type,
      image: job.job_image ? this.sharedService.cleanImageUrl(job.job_image) : this.placeholderImg,
      typeClass: this.getTypeClass(job.work_type)
    };
  }

  private mapPerson(p: any): Person {
    return {
      code: p.code,
      role_code: p.role_code ?? '',
      status: p.status ?? '',
      fullname: p.fullname ?? 'Unknown',
      skills: p.skills ?? 'No skills listed',
      profession: p.profession ?? '',
      image: p.photo_pic ? this.sharedService.cleanImageUrl(p.photo_pic) : this.placeholderImg,
      isOnline: !!p.is_online,
      cover: p.coverphoto ? this.sharedService.cleanImageUrl(p.coverphoto) : null,
      follow_status: p.follow_status,
      follow_id: p.id ?? null
    };
  }

  /** same follow / cancel / unfollow flow as "people you may know" */
  AddConnect(person: Person): void {
    if (!person?.code) {
      this.alert.toastrWarning('⚠️ No user code provided.');
      return;
    }

    let confirmMessage = '';
    let successAction = '';
    switch (person.follow_status) {
      case 'not_following':
        confirmMessage = 'Send a follow request to this user?';
        successAction = 'Follow request sent.';
        break;
      case 'pending':
        confirmMessage = 'Cancel your pending follow request?';
        successAction = 'Follow request canceled.';
        break;
      case 'accepted':
        confirmMessage = 'Unfollow this user?';
        successAction = 'Unfollowed successfully.';
        break;
      default:
        return;
    }

    this.alert.popupWarning(person.fullname, confirmMessage).then((result) => {
      if (!result.value) return;

      const action$ = person.follow_status === 'accepted'
        ? this.profile.Unfollow(person.follow_id ?? 0)
        : this.profile.AddFollow(String(person.code));

      action$.subscribe({
        next: (res: any) => {
          if (res.status === true || res.success === true) {
            this.alert.toastrSuccess(successAction);
            const status = res.follow_status || 'not_following';
            const update = (list: Person[]) => list.map(p => p.code === person.code ? { ...p, follow_status: status } : p);
            this.onlinePeople = update(this.onlinePeople);
            this.offlinePeople = update(this.offlinePeople);
            this.filteredOnlinePeople = update(this.filteredOnlinePeople);
            this.filteredOfflinePeople = update(this.filteredOfflinePeople);
          } else {
            this.alert.toastrError(res.message || 'Action failed.');
          }
        },
        error: (err: any) => {
          this.alert.toastrError(err.error?.message || 'Something went wrong.');
        }
      });
    });
  }

  /** after blocking someone, take them out of the lists at once */
  removeBlocked(code: any): void {
    const keep = (list: Person[]) => list.filter(p => String(p.code) !== String(code));
    this.onlinePeople = keep(this.onlinePeople);
    this.offlinePeople = keep(this.offlinePeople);
    this.filteredOnlinePeople = keep(this.filteredOnlinePeople);
    this.filteredOfflinePeople = keep(this.filteredOfflinePeople);
  }

  private getTypeClass(type?: string): string {
    if (!type) return 'default';
    const normalized = type.toLowerCase().trim();

    if (normalized.includes('remote') || normalized.includes('home')) return 'remote';
    if (normalized.includes('hybrid')) return 'hybrid';
    if (normalized.includes('onsite') || normalized.includes('on-site') || normalized.includes('office')) return 'onsite';
    if (normalized.includes('freelance') || normalized.includes('contract')) return 'freelance';
    if (normalized.includes('part')) return 'parttime';
    if (normalized.includes('full')) return 'fulltime';

    return 'default';
  }

  private getCurrencySymbol(code?: string): string {
    const map: Record<string, string> = { PHP: '₱', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };
    return code ? (map[code] ?? code + ' ') : '';
  }
}