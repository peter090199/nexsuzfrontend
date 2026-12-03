import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { AuthService } from 'src/app/services/auth.service';
import { PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { PublicRecruiterComponent } from './public-recruiter.component';

describe('PublicRecruiterComponent', () => {
  const company: any = {
    key: 'acme-0123456789ab', name: 'Acme', logo: null, industry: 'Software', website: 'https://acme.example', about: 'We build.',
    location: 'Cebu', open_jobs: 1, recruiter: null,
    jobs: [{ slug: 'dev-tr-1', job_name: 'Developer', location: 'Cebu', employment_type: 'Full-time', work_type: 'Remote',
      currency: null, min_salary: null, max_salary: null, salary_period: null, created_at: null }],
  };

  function create() {
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [PublicRecruiterComponent],
      providers: [{ provide: ActivatedRoute, useValue: { paramMap: new BehaviorSubject(convertToParamMap({ key: company.key })) } }],
    });
    spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.returnValue(false);
    return TestBed.createComponent(PublicRecruiterComponent);
  }

  it('shows a guest the company and its open jobs, linking each job page', () => {
    const fixture = create();
    spyOn(TestBed.inject(PublicJobsService), 'recruiter').and.returnValue(of({ success: true, data: company }));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Acme');
    expect(el.textContent).toContain('Developer');
    expect(el.querySelector('a.pr-job')!.getAttribute('href')).toBe('/jobs/dev-tr-1');
    expect(el.textContent).not.toContain('Recruiter');          // no opt-in: no personal profile link
  });

  it('links the recruiter profile only when it is open to visitors', () => {
    const fixture = create();
    spyOn(TestBed.inject(PublicJobsService), 'recruiter').and.returnValue(of({ success: true,
      data: { ...company, recruiter: { name: 'Ann Recruiter', profile_code: '701' } } }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a.pr-recruiter')!.getAttribute('href')).toBe('/p/701');
  });

  it('shows "not available" for an unknown company', () => {
    const fixture = create();
    spyOn(TestBed.inject(PublicJobsService), 'recruiter').and.returnValue(throwError(() => ({ status: 404 })));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('not available');
  });
});
