import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { of, Subject } from 'rxjs';
import { JobsectionComponent } from './jobsection.component';

describe('JobsectionComponent', () => {
  let component: JobsectionComponent;
  let fixture: ComponentFixture<JobsectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ JobsectionComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(JobsectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('gives a recruiter Manage Job on their own vacancies and no Apply button', () => {
    spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.returnValue(true);
    const el = fixture.nativeElement as HTMLElement;
    const buttons = (role: string) => {
      sessionStorage.setItem('role', role);
      component.isLoading = false;
      component.searchType = 'jobs';
      (component as any).ownJobs = new Set(['TR-1']);
      component.filteredJobs = [{ transNo: 'TR-1', job_name: 'Mine' }, { transNo: 'TR-2', job_name: 'Theirs' }] as any;
      fixture.detectChanges();
      return Array.from(el.querySelectorAll('.job-footer button')).map(b => b.textContent!.trim());
    };

    expect(buttons('DEF-CLIENT')).toEqual(['Manage Job']);
    expect(buttons('DEF-USERS')).toEqual(['Apply Now', 'Apply Now']);
    sessionStorage.removeItem('role');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Load More Jobs', () => {
    const job = (n: number) => ({ transNo: 'TR-' + n, job_name: 'Job ' + n, work_type: 'Remote' });
    const page = (jobs: any[], current: number, hasMore: boolean, filters: any = null) => ({
      success: true,
      data: { data: jobs, current_page: current, last_page: hasMore ? current + 1 : current, total: 13 },
      meta: { current_page: current, last_page: hasMore ? current + 1 : current, per_page: 12, total: 13, has_more: hasMore },
      filters,
    });

    it('asks for 12, appends the next page without repeats, then hides the button', async () => {
      const list = spyOn(TestBed.inject(PublicJobsService), 'list').and.returnValues(
        of(page(Array.from({ length: 12 }, (_, i) => job(i + 1)), 1, true, { employment_type: ['Full-time'], work_type: [], experience_level: [] })),
        of(page([job(12), job(13)], 2, false)),   // TR-12 moved down a page because a new job was posted
      );

      await component.getActiveJobsByCode(1);
      expect(list.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ page: 1, per_page: 12 }));
      expect(component.jobs.length).toBe(12);
      expect(component.hasMore).toBeTrue();
      fixture.detectChanges();
      const first = fixture.nativeElement.querySelector('.job-card');
      expect(fixture.nativeElement.querySelector('.load-more button').textContent.trim()).toBe('Load More Jobs');

      component.loadMore();
      component.loadMore();                     // a second tap while loading asks nothing
      await fixture.whenStable();
      expect(list).toHaveBeenCalledTimes(2);
      expect(component.jobs.map(j => j.transNo)).toEqual(Array.from({ length: 13 }, (_, i) => 'TR-' + (i + 1)));
      expect(component.filterOptions.employment_type).toEqual(['Full-time']);   // page 2 carries no filters

      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.job-card')).toBe(first);   // existing cards are not re-rendered
      expect(fixture.nativeElement.querySelector('.load-more')).toBeNull();
    });

    it('a new search starts again at page 1 and a slower old page is ignored', async () => {
      const older = new Subject<any>();
      const list = spyOn(TestBed.inject(PublicJobsService), 'list').and.returnValues(older, of(page([job(99)], 1, false)));
      component.jobs = [job(1)] as any;
      component.currentPage = 1;
      component.hasMore = true;

      const loadingMore = component.getActiveJobsByCode(2);
      await component.getActiveJobsByCode(1);
      older.next(page([job(2)], 2, true));
      older.complete();
      await loadingMore;

      expect(list.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ page: 1 }));
      expect(component.jobs.map(j => j.transNo)).toEqual(['TR-99']);
      expect(component.hasMore).toBeFalse();
    });
  });

  describe('People filter needs sign in', () => {
    it('a guest who taps People is sent to sign in, then back to the people view', () => {
      const auth = TestBed.inject(AuthService);
      spyOn(auth, 'isLoggedIn').and.returnValue(false);
      const nav = spyOn(TestBed.inject(Router), 'navigate');

      component.setSearchType('people');

      expect(nav).toHaveBeenCalledWith(['/signin'], { queryParams: { view: 'people' } });
      expect(component.searchType).toBe('jobs');           // stays on jobs: no people shown to a guest
    });

    it('a signed-in user gets the people view', () => {
      spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.returnValue(true);
      const nav = spyOn(TestBed.inject(Router), 'navigate');
      spyOn(component, 'getActivePeopleByCode').and.returnValue(Promise.resolve());

      component.setSearchType('people');

      expect(component.searchType).toBe('people');
      expect(nav).not.toHaveBeenCalled();
      expect(component.getActivePeopleByCode).toHaveBeenCalled();
    });
  });
});
