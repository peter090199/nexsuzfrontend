import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { AuthService } from 'src/app/services/auth.service';
import { PostAuthRedirectService } from 'src/app/services/Jobs/post-auth-redirect.service';
import { PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { PublicJobApplyComponent } from './public-job-apply.component';

/** "Apply now" scenarios A-D: guest, existing seeker (via registration page link), employer/admin, signed-in seeker */
describe('PublicJobApplyComponent', () => {
  const slug = 'dev-tr-000007';
  let nav: jasmine.Spy;
  let detail: jasmine.Spy;

  function create(loggedIn: boolean, role: string | null) {
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublicJobApplyComponent],
      providers: [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ slug }) } } }],
    });
    spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.returnValue(loggedIn);
    role ? sessionStorage.setItem('role', role) : sessionStorage.removeItem('role');
    nav = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
    detail = spyOn(TestBed.inject(PublicJobsService), 'detail');
    const fixture = TestBed.createComponent(PublicJobApplyComponent);
    return fixture;
  }

  afterEach(() => { sessionStorage.removeItem('role'); localStorage.removeItem('nx_post_auth_redirect'); });

  it('sends a guest to Job Seeker registration and remembers the job (A/B)', () => {
    const fixture = create(false, null);
    fixture.detectChanges();

    expect(nav).toHaveBeenCalledWith(['/register'],
      { queryParams: { role: 'individual', redirect: `/jobs/${slug}/apply` }, replaceUrl: true });
    expect(TestBed.inject(PostAuthRedirectService).peek()).toBe(`/jobs/${slug}/apply`);
    expect(detail).not.toHaveBeenCalled();
  });

  it('tells an employer or admin they cannot apply (C)', () => {
    for (const role of ['DEF-CLIENT', 'DEF-MASTERADMIN']) {
      TestBed.resetTestingModule();
      const fixture = create(true, role);
      fixture.detectChanges();
      expect(fixture.componentInstance.state).toBe('employer');
      expect(nav).not.toHaveBeenCalled();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Job seeker accounts only');
    }
  });

  it('opens the application form for a signed-in job seeker (D)', () => {
    const fixture = create(true, 'DEF-USERS');
    detail.and.returnValue(of({ success: true, data: { transNo: 'TR-000007', slug, accepting_applications: true } as any, related: [] }));
    fixture.detectChanges();

    expect(nav).toHaveBeenCalledWith(['/DEF-USERS/apply-job', 'TR-000007'], { queryParams: { job: slug }, replaceUrl: true });
  });

  it('does not open the form for a closed or missing job', () => {
    const fixture = create(true, 'DEF-USERS');
    detail.and.returnValue(of({ success: true, data: { transNo: 'T', slug, accepting_applications: false, closed_reason: 'Full' } as any, related: [] }));
    fixture.detectChanges();
    expect(fixture.componentInstance.state).toBe('unavailable');

    detail.and.returnValue(throwError(() => ({ status: 404 })));
    fixture.componentInstance.resolve();
    expect(fixture.componentInstance.state).toBe('unavailable');
    expect(nav).not.toHaveBeenCalled();
  });
});

describe('PostAuthRedirectService', () => {
  it('only accepts paths inside the app', () => {
    for (const ok of ['/jobs/a-b/apply', '/DEF-USERS/dashboard']) { expect(PostAuthRedirectService.isSafe(ok)).toBeTrue(); }
    for (const bad of ['//evil.com', 'https://evil.com', '/\\evil.com', 'jobs/x', '', null, '/a\nb']) {
      expect(PostAuthRedirectService.isSafe(bad as any)).toBeFalse();
    }
  });

  it('remembers a destination until it is used', () => {
    const s = new PostAuthRedirectService();
    s.remember('/jobs/x/apply');
    s.remember('https://evil.com');           // ignored
    expect(s.peek()).toBe('/jobs/x/apply');
    expect(s.consume(null)).toBe('/jobs/x/apply');
    expect(s.peek()).toBeNull();
    expect(s.consume('/jobs/y')).toBe('/jobs/y');
  });
});
