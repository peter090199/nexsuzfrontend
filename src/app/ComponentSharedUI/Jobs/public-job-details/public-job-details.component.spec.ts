import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { AuthService } from 'src/app/services/auth.service';
import { PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { PublicJobDetailsComponent } from './public-job-details.component';
import { MatDialog } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ShareJobDialogComponent } from '../share-job-dialog/share-job-dialog.component';

describe('PublicJobDetailsComponent', () => {
  const slug = 'dev-tr-000007';
  const job: any = {
    job_id: 7, transNo: 'TR-000007', slug, job_name: 'Developer', company: 'Acme', job_position: 'Dev', job_image: null,
    location: 'Cebu', work_type: 'Work From Home', employment_type: 'Full-time', experience_level: 'Mid', currency: 'PHP',
    min_salary: 20000, max_salary: 30000, salary_period: 'Monthly', application_deadline: '2099-01-01', created_at: '2026-12-01 10:00:00',
    education: null, vacancies: 2, job_about: 'About us', job_description: '- Build\n- Test', qualification: null,
    preferred_qualifications: null, required_skills: ['Angular'], benefits: null, allow_cv: true, updated_at: null,
    accepting_applications: true, closed_reason: null, questions_count: 0,
    company_info: { name: 'Acme', logo: null, location: 'Cebu', open_jobs: 1 },
  };

  function create(loggedIn: boolean) {
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublicJobDetailsComponent],
      providers: [{ provide: ActivatedRoute, useValue: { paramMap: new BehaviorSubject(convertToParamMap({ slug })) } }],
    });
    spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.returnValue(loggedIn);
    return TestBed.createComponent(PublicJobDetailsComponent);
  }

  afterEach(() => sessionStorage.removeItem('role'));

  it('shows the full job to a guest and sets the page title and JobPosting data', () => {
    const fixture = create(false);
    spyOn(TestBed.inject(PublicJobsService), 'detail').and.returnValue(of({ success: true, data: job, related: [] }));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Developer');
    expect(text).toContain('Responsibilities');
    expect(text).toContain('Apply now');
    expect(document.title).toContain('Developer - Acme');
    const ld = JSON.parse(document.getElementById('nx-jobposting-ld')!.textContent!);
    expect(ld['@type']).toBe('JobPosting');
    expect(ld.employmentType).toBe('FULL_TIME');
    expect(ld.baseSalary.value.unitText).toBe('MONTH');
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute('href')).toContain(`/jobs/${slug}`);

    fixture.destroy();
    expect(document.getElementById('nx-jobposting-ld')).toBeNull();
  });

  it('Apply now goes to the apply gate, never straight to registration', () => {
    const fixture = create(false);
    spyOn(TestBed.inject(PublicJobsService), 'detail').and.returnValue(of({ success: true, data: job, related: [] }));
    const nav = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
    fixture.detectChanges();

    fixture.componentInstance.apply();
    expect(nav).toHaveBeenCalledWith(['/jobs', slug, 'apply']);
  });

  it('an employer can read the job but not apply', () => {
    sessionStorage.setItem('role', 'DEF-CLIENT');
    const fixture = create(true);
    spyOn(TestBed.inject(PublicJobsService), 'detail').and.returnValue(of({ success: true, data: job, related: [] }));
    fixture.detectChanges();

    expect(fixture.componentInstance.canApply).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Only Individual / Job Seeker accounts can apply');
  });

  it('shows "no longer available" for a closed or unknown job', () => {
    const fixture = create(false);
    spyOn(TestBed.inject(PublicJobsService), 'detail').and.returnValue(throwError(() => ({ status: 404 })));
    fixture.detectChanges();
    expect(fixture.componentInstance.notFound).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('no longer available');
  });

  describe('Share job (no sign-in needed)', () => {
    function loaded() {
      const fixture = create(false);
      spyOn(TestBed.inject(PublicJobsService), 'detail').and.returnValue(of({ success: true, data: job, related: [] }));
      fixture.detectChanges();
      return fixture;
    }
    const touch = (yes: boolean) => spyOn(window, 'matchMedia').and.returnValue({ matches: yes } as MediaQueryList);

    it('phones open the native share sheet with the title, company and public link', async () => {
      const fixture = loaded();
      touch(true);
      const share = jasmine.createSpy('share').and.returnValue(Promise.resolve());
      (navigator as any).share = share;
      const open = spyOn(TestBed.inject(MatDialog), 'open');

      await fixture.componentInstance.share();

      expect(share).toHaveBeenCalledWith({ title: 'Developer', url: `${window.location.origin}/jobs/${slug}`,
        text: 'Job Opportunity: Developer at Acme\n\nView job details and apply:' });
      expect(open).not.toHaveBeenCalled();
      delete (navigator as any).share;
    });

    it('a cancelled native share is silent', async () => {
      const fixture = loaded();
      touch(true);
      (navigator as any).share = () => Promise.reject(Object.assign(new Error('cancel'), { name: 'AbortError' }));
      const open = spyOn(TestBed.inject(MatDialog), 'open');
      const toast = spyOn(TestBed.inject(NotificationsService), 'toastrError');

      await fixture.componentInstance.share();

      expect(open).not.toHaveBeenCalled();
      expect(toast).not.toHaveBeenCalled();
      delete (navigator as any).share;
    });

    it('desktop opens the share popup with the job public link', async () => {
      const fixture = loaded();
      touch(false);
      const open = spyOn(TestBed.inject(MatDialog), 'open');

      await fixture.componentInstance.share();

      expect(open).toHaveBeenCalledWith(ShareJobDialogComponent, jasmine.objectContaining({
        data: { title: 'Developer', company: 'Acme', url: `${window.location.origin}/jobs/${slug}` } }));
    });
  });

  it('lists bullet text as a list', () => {
    const fixture = create(false);
    expect(fixture.componentInstance.block('- a\n- b').bullets).toEqual(['a', 'b']);
    expect(fixture.componentInstance.block('One paragraph.').paragraphs).toEqual(['One paragraph.']);
  });
});
