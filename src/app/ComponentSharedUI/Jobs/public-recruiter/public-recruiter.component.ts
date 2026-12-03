import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/auth.service';
import { PublicJobsService, PublicRecruiter } from 'src/app/services/Jobs/public-jobs.service';

/**
 * /companies/:key, a recruiter's public company page. Open to everyone, refreshable and shareable.
 * Business information and open jobs only; the API never sends contact details or applicant data.
 */
@Component({
  selector: 'app-public-recruiter',
  templateUrl: './public-recruiter.component.html',
  styleUrls: ['../public-job-details/public-job-details.component.css', './public-recruiter.component.css']
})
export class PublicRecruiterComponent implements OnInit, OnDestroy {
  company: PublicRecruiter | null = null;
  loading = true;
  notFound = false;
  loadError = false;
  role: string | null = null;

  readonly placeholderImg = 'assets/images/logo2.png';
  readonly salary = PublicJobsService.salary;
  readonly postedAgo = PublicJobsService.postedAgo;
  private sub?: Subscription;
  private key = '';
  private defaultTitle = '';

  constructor(private route: ActivatedRoute, private jobs: PublicJobsService, private auth: AuthService,
    private title: Title, private meta: Meta) { }

  ngOnInit(): void {
    this.role = this.auth.isLoggedIn() ? sessionStorage.getItem('role') : null;
    this.defaultTitle = this.title.getTitle();
    this.sub = this.route.paramMap.subscribe(p => { this.key = p.get('key') || ''; this.load(); });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.title.setTitle(this.defaultTitle);
  }

  get isLoggedIn(): boolean { return !!this.role; }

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
    this.jobs.recruiter(this.key).subscribe({
      next: res => {
        this.loading = false;
        this.company = res?.data ?? null;
        if (!this.company) { this.notFound = true; return; }
        this.title.setTitle(`${this.company.name} - Jobs and company information | Nexsuz`);
        const about = (this.company.about || `${this.company.name} has ${this.company.open_jobs} open job(s) on Nexsuz.`).replace(/\s+/g, ' ');
        this.meta.updateTag({ name: 'description', content: about.length > 160 ? about.slice(0, 157) + '...' : about });
      },
      error: err => {
        this.loading = false;
        this.company = null;
        if (err?.status === 404) { this.notFound = true; } else { this.loadError = true; }
      }
    });
  }

  imgError(ev: Event): void {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith(this.placeholderImg)) { img.src = this.placeholderImg; }
  }
}
