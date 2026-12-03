import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/auth.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { JobListService } from 'src/app/services/Jobs/job-list.service';
import { JobSeoService } from 'src/app/services/Jobs/job-seo.service';
import { PublicJobCard, PublicJobDetail, PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { MatDialog } from '@angular/material/dialog';
import { environment } from 'src/environments/environment';
import { ShareJobData, ShareJobDialogComponent, shareJobText } from '../share-job-dialog/share-job-dialog.component';

/** a block of job text, shown as a bullet list when the poster wrote one, otherwise as paragraphs */
interface TextBlock { bullets: string[]; paragraphs: string[]; }

/**
 * /jobs/:slug, the public job page. Anyone can open, refresh and share it; nothing here needs a sign-in.
 * Only "Apply now" is protected, and that goes through /jobs/:slug/apply (PublicJobApplyComponent).
 */
@Component({
  selector: 'app-public-job-details',
  templateUrl: './public-job-details.component.html',
  styleUrls: ['./public-job-details.component.css']
})
export class PublicJobDetailsComponent implements OnInit, OnDestroy {
  job: PublicJobDetail | null = null;
  related: PublicJobCard[] = [];
  loading = true;
  notFound = false;
  loadError = false;

  /** signed-in state: what the Apply button can do */
  role: string | null = null;
  applied = false;
  saved = false;
  saving = false;
  showStickyApply = false;

  readonly placeholderImg = 'assets/images/logo2.png';
  private sub?: Subscription;
  private slug = '';

  readonly salary = PublicJobsService.salary;
  readonly postedAgo = PublicJobsService.postedAgo;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private location: Location,
    private jobs: PublicJobsService,
    private seo: JobSeoService,
    private auth: AuthService,
    private jobList: JobListService,
    private notify: NotificationsService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    this.role = this.auth.isLoggedIn() ? sessionStorage.getItem('role') : null;
    // the same component is reused when a related job is opened, so follow the parameter
    this.sub = this.route.paramMap.subscribe(p => {
      this.slug = p.get('slug') || '';
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.seo.reset();
  }

  get isLoggedIn(): boolean { return !!this.role; }
  get isJobSeeker(): boolean { return this.role === 'DEF-USERS'; }
  /** employers and administrators read jobs but never apply as job seekers */
  get isEmployerOrAdmin(): boolean { return !!this.role && this.role !== 'DEF-USERS'; }
  get canApply(): boolean { return !!this.job?.accepting_applications && !this.applied && !this.isEmployerOrAdmin; }

  get dashboardLink(): string {
    const map: Record<string, string> = {
      'DEF-USERS': '/DEF-USERS/dashboard', 'DEF-CLIENT': '/DEF-CLIENT/client-dashboard',
      'DEF-ADMIN': '/DEF-ADMIN/admin-dashboard', 'DEF-MASTERADMIN': '/DEF-MASTERADMIN/admin-dashboard',
    };
    return (this.role && map[this.role]) || '/';
  }

  load(): void {
    this.loading = true;
    this.notFound = false;
    this.loadError = false;
    this.applied = false;
    this.saved = false;

    this.jobs.detail(this.slug).subscribe({
      next: res => {
        this.loading = false;
        if (!res?.success || !res.data) { this.notFound = true; return; }
        this.job = res.data;
        this.related = res.related || [];

        // an old or shortened link: show the current address without adding a history entry
        if (this.job.slug && this.job.slug !== this.slug) {
          this.slug = this.job.slug;
          this.location.replaceState(`/jobs/${this.job.slug}`);
        }
        this.seo.apply(this.job, this.canonicalUrl);
        this.loadMyState();
        window.scrollTo({ top: 0 });
      },
      error: err => {
        this.loading = false;
        this.job = null;
        this.seo.reset();
        if (err?.status === 404) { this.notFound = true; } else { this.loadError = true; }
      }
    });
  }

  /** for a signed-in job seeker: already applied? saved? (best effort, the page works without it) */
  private loadMyState(): void {
    if (!this.isJobSeeker || !this.job) { return; }
    const job = this.job;
    this.jobList.getAppliedStatus(job.transNo).subscribe({
      next: (r: any) => this.applied = !!r?.success && Array.isArray(r?.data) ? r.data.length > 0 : !!r?.success,
      error: () => this.applied = false,
    });
    this.jobList.getSaveJobs().subscribe({
      next: (r: any) => {
        const list = r?.data ?? r?.jobs ?? r ?? [];
        this.saved = Array.isArray(list) && list.some((s: any) => Number(s.job_id) === job.job_id);
      },
      error: () => { /* not critical */ },
    });
  }

  get canonicalUrl(): string { return this.publicUrl; }

  apply(): void {
    if (!this.job || !this.canApply) { return; }
    this.router.navigate(['/jobs', this.job.slug, 'apply']);
  }

  toggleSave(): void {
    if (!this.job) { return; }
    if (!this.isLoggedIn) {
      this.router.navigate(['/signin'], { queryParams: { redirect: `/jobs/${this.job.slug}` } });
      return;
    }
    if (!this.isJobSeeker || this.saving) { return; }
    this.saving = true;
    this.jobList.saveJob(this.job.job_id).subscribe({
      next: (r: any) => {
        this.saving = false;
        this.saved = !!r?.saved;
        this.notify.toastrSuccess(this.saved ? 'Job saved.' : 'Job removed from saved jobs.');
      },
      error: () => { this.saving = false; this.notify.toastrError('Could not save this job. Please try again.'); }
    });
  }

  /** what a share carries: the job's public title, company and address (nothing private) */
  get shareData(): ShareJobData | null {
    return this.job ? { title: this.job.job_name, company: this.job.company, url: this.publicUrl } : null;
  }

  /**
   * Share job. Phones and tablets with a native share sheet get it (Messenger, Facebook, Gmail, SMS... whatever is
   * installed); a cancelled share is silent. Everything else (desktop, or a share the browser refuses) gets the popup.
   * No sign-in needed.
   */
  async share(): Promise<void> {
    const data = this.shareData;
    if (!data) { return; }
    const nav: any = navigator;
    const touch = !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

    if (touch && typeof nav.share === 'function') {
      try {
        await nav.share({ title: data.title, text: shareJobText(data), url: data.url });
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') { return; }     // the visitor closed the share sheet
      }
    }
    this.dialog.open(ShareJobDialogComponent, {
      data, width: '520px', maxWidth: '94vw', autoFocus: true, restoreFocus: true,
      ariaLabelledBy: 'sj-title', panelClass: 'nx-share-dialog',
    });
  }

  /** the address people receive: the configured public site (production) or the one this page is open on */
  get publicUrl(): string {
    const base = ((environment as any).publicSiteUrl || window.location.origin).replace(/\/+$/, '');
    return `${base}/jobs/${this.job?.slug || this.slug}`;
  }

  /** "Remote", "Hybrid" or "On-site", from the free-text work type */
  arrangement(workType: string | null | undefined): string | null {
    const s = (workType || '').toLowerCase();
    if (!s) { return null; }
    if (s.includes('hybrid')) { return 'Hybrid'; }
    if (s.includes('remote') || s.includes('home')) { return 'Remote'; }
    if (s.includes('site') || s.includes('office')) { return 'On-site'; }
    return workType || null;
  }

  block(text: string | null | undefined): TextBlock {
    const lines = (text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const marker = /^([-*•·▪]|\d+[.)])\s+/;
    const marked = lines.filter(l => marker.test(l)).length;
    if (lines.length > 1 && marked >= Math.ceil(lines.length / 2)) {
      return { bullets: lines.map(l => l.replace(marker, '')), paragraphs: [] };
    }
    return { bullets: [], paragraphs: lines };
  }

  imgError(ev: Event): void {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith(this.placeholderImg)) { img.src = this.placeholderImg; }
  }

  /** the mobile Apply bar appears once the header's Apply button has scrolled away */
  @HostListener('window:scroll')
  onScroll(): void {
    this.showStickyApply = window.innerWidth < 900 && window.scrollY > 380;
  }
}
