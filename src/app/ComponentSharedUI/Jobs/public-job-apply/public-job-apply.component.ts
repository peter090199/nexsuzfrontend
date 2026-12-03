import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { PostAuthRedirectService } from 'src/app/services/Jobs/post-auth-redirect.service';
import { PublicJobDetail, PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';

/**
 * /jobs/:slug/apply: where every "Apply now" goes. It decides, it never shows a form itself:
 *
 *  - guest                         -> Individual / Job Seeker registration, which brings them back here afterwards
 *  - signed-in Job Seeker          -> the application form (/DEF-USERS/apply-job/:transNo)
 *  - signed-in employer / admin    -> a message: those accounts don't apply
 *
 * Every move uses replaceUrl, so the browser Back button returns to the job page, not to this hop.
 * The API enforces the same rules (AppliedJobController); this page only spares people a dead end.
 */
@Component({
  selector: 'app-public-job-apply',
  template: `
<div class="pa">
  <section class="pa-card" *ngIf="state === 'loading'" aria-busy="true">
    <mat-progress-spinner mode="indeterminate" diameter="36"></mat-progress-spinner>
    <p>Opening the application...</p>
  </section>

  <section class="pa-card" *ngIf="state === 'employer'" role="alert">
    <mat-icon>badge</mat-icon>
    <h1>Job seeker accounts only</h1>
    <p>You're signed in with an employer or administrator account. Applications can only be submitted from an
      Individual / Job Seeker account.</p>
    <div class="pa-actions">
      <a mat-stroked-button [routerLink]="['/jobs', slug]">Back to the job</a>
      <a mat-flat-button color="primary" [routerLink]="dashboardLink">Go to my dashboard</a>
    </div>
  </section>

  <section class="pa-card" *ngIf="state === 'unavailable'" role="alert">
    <mat-icon>work_off</mat-icon>
    <h1>{{ job ? 'Applications are closed' : 'This job is no longer available' }}</h1>
    <p>{{ job?.closed_reason || 'It may have been filled, closed, or its application deadline has passed.' }}</p>
    <div class="pa-actions">
      <a mat-flat-button color="primary" routerLink="/" fragment="jobs-section">Browse open jobs</a>
    </div>
  </section>

  <section class="pa-card" *ngIf="state === 'error'" role="alert">
    <mat-icon>cloud_off</mat-icon>
    <h1>We couldn't open this application</h1>
    <p>Please check your connection and try again.</p>
    <div class="pa-actions">
      <a mat-stroked-button [routerLink]="['/jobs', slug]">Back to the job</a>
      <button mat-flat-button color="primary" type="button" (click)="resolve()">Try again</button>
    </div>
  </section>
</div>`,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f3f4f7; font-family: Verdana, Geneva, Tahoma, sans-serif; }
    .pa { max-width: 560px; margin: 0 auto; padding: 64px 16px; }
    .pa-card { background: #fff; border: 1px solid #e3e7ee; border-radius: 12px; padding: 32px 24px; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .pa-card mat-icon { font-size: 44px; width: 44px; height: 44px; color: #0a66c2; }
    h1 { font-size: 20px; margin: 6px 0 0; } p { color: #5b6474; font-size: 14px; line-height: 1.6; margin: 0; }
    .pa-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 14px; }
  `]
})
export class PublicJobApplyComponent implements OnInit {
  state: 'loading' | 'employer' | 'unavailable' | 'error' = 'loading';
  slug = '';
  job: PublicJobDetail | null = null;
  private role: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private auth: AuthService,
    private jobs: PublicJobsService,
    private redirects: PostAuthRedirectService,
  ) { }

  ngOnInit(): void {
    this.slug = this.route.snapshot.paramMap.get('slug') || '';
    this.resolve();
  }

  get dashboardLink(): string {
    const map: Record<string, string> = {
      'DEF-CLIENT': '/DEF-CLIENT/client-dashboard', 'DEF-ADMIN': '/DEF-ADMIN/admin-dashboard',
      'DEF-MASTERADMIN': '/DEF-MASTERADMIN/admin-dashboard', 'DEF-USERS': '/DEF-USERS/dashboard',
    };
    return (this.role && map[this.role]) || '/';
  }

  resolve(): void {
    this.state = 'loading';
    const here = `/jobs/${this.slug}/apply`;

    // Scenario A/B: not signed in -> register as a job seeker (the page links to sign-in for existing accounts)
    if (!this.auth.isLoggedIn()) {
      this.redirects.remember(here);
      this.router.navigate(['/register'], { queryParams: { role: 'individual', redirect: here }, replaceUrl: true });
      return;
    }

    // Scenario C: employers and administrators never apply as job seekers
    this.role = sessionStorage.getItem('role');
    if (this.role !== 'DEF-USERS') {
      this.state = 'employer';
      return;
    }

    // Scenario D: a job seeker -> the application form for this job
    this.jobs.detail(this.slug).subscribe({
      next: res => {
        this.job = res?.data ?? null;
        if (!this.job) { this.state = 'unavailable'; return; }
        if (!this.job.accepting_applications) { this.state = 'unavailable'; return; }
        this.router.navigate(['/DEF-USERS/apply-job', this.job.transNo], { queryParams: { job: this.job.slug }, replaceUrl: true });
      },
      error: err => this.state = err?.status === 404 ? 'unavailable' : 'error',
    });
  }
}
