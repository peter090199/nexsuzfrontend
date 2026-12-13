import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from 'src/app/services/auth.service';
import { PublicJobsService } from 'src/app/services/Jobs/public-jobs.service';
import { SearchService } from 'src/app/services/search.service';
import { SearchHistoryService } from 'src/app/services/Search/search-history.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { JobsectionComponent, RecentSearch } from './jobsection.component';

const r = (id: number, keyword: string, category = 'jobs'): RecentSearch => ({ id, keyword, category, searched_at: new Date().toISOString() });
const jobsPage = { success: true, data: { data: [], current_page: 1, last_page: 1, total: 0 }, meta: { current_page: 1, last_page: 1, total: 0, has_more: false } };

describe('JobsectionComponent recent searches', () => {
  let fixture: ComponentFixture<JobsectionComponent>;
  let component: JobsectionComponent;
  let history: jasmine.SpyObj<SearchHistoryService>;
  let loggedIn: boolean;
  const el = () => fixture.nativeElement as HTMLElement;

  const create = () => {
    fixture = TestBed.createComponent(JobsectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    loggedIn = true;
    history = jasmine.createSpyObj('SearchHistoryService', ['getRecentSearches', 'recordSearch', 'removeRecentSearch', 'clearRecentSearches']);
    history.getRecentSearches.and.returnValue(of({ data: [r(2, 'angular'), r(1, 'Ana Santos', 'people')] }));
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [JobsectionComponent],
      providers: [{ provide: SearchHistoryService, useValue: history }],
    }).compileComponents();
    spyOn(TestBed.inject(AuthService), 'isLoggedIn').and.callFake(() => loggedIn);
    spyOn(TestBed.inject(PublicJobsService), 'list').and.returnValue(of(jobsPage) as any);
  });

  it('loads the latest 10 once and lists them newest first with category and time', () => {
    create();
    expect(history.getRecentSearches).toHaveBeenCalledTimes(1);
    expect(history.getRecentSearches).toHaveBeenCalledWith(10);
    const items = Array.from(el().querySelectorAll('[data-testid="recent-item"]')).map(b => ['.rs-kw', '.rs-cat', 'time'].map(s => b.querySelector(s)!.textContent!.trim()).join('|'));
    expect(items).toEqual(['angular|Jobs|Just now', 'Ana Santos|People|Just now']);
  });

  it('guests get no history and no request', () => {
    loggedIn = false;
    create();
    expect(history.getRecentSearches).not.toHaveBeenCalled();
    expect(el().querySelector('[data-testid="recent-searches"]')).toBeNull();
  });

  it('shows the empty state, and hides the list while typing', () => {
    history.getRecentSearches.and.returnValue(of({ data: [] }));
    create();
    expect(el().querySelector('[data-testid="recent-empty"]')).not.toBeNull();
    component.searchText = 'dev';
    fixture.detectChanges();
    expect(el().querySelector('[data-testid="recent-searches"]')).toBeNull();
  });

  it('a submitted search is recorded after it succeeds and the answer replaces the list (no extra GET)', async () => {
    history.recordSearch.and.returnValue(of({ data: [r(3, 'laravel'), r(2, 'angular')] }));
    create();
    component.searchText = '  laravel ';
    await component.submitSearch();
    expect(history.recordSearch).toHaveBeenCalledWith('laravel', 'jobs');
    expect(component.recentSearches.map(x => x.keyword)).toEqual(['laravel', 'angular']);
    expect(history.getRecentSearches).toHaveBeenCalledTimes(1);

    history.recordSearch.calls.reset();
    component.searchText = '';
    await component.submitSearch();                                  // an empty search is not history
    component.onSearch();                                            // typing alone is not a submitted search
    expect(history.recordSearch).not.toHaveBeenCalled();
  });

  it('clicking an entry repeats it in its own category', async () => {
    const people = spyOn(TestBed.inject(SearchService), 'searchUsers').and.returnValue(of({ success: true, online: [], offline: [], meta: {} }) as any);
    history.recordSearch.and.returnValue(of({ data: [] }));
    create();
    (el().querySelectorAll('[data-testid="recent-item"]')[1] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(component.searchType).toBe('people');
    expect(component.searchText).toBe('Ana Santos');
    expect(people).toHaveBeenCalledWith('Ana Santos', 1, jasmine.any(Number));
    expect(people).toHaveBeenCalledTimes(1);
    expect(history.recordSearch).toHaveBeenCalledWith('Ana Santos', 'people');
  });

  it('removes one entry, and puts it back if the server fails', () => {
    history.removeRecentSearch.and.returnValues(of({ success: true }), throwError(() => ({ status: 500 })));
    const toast = spyOn(TestBed.inject(NotificationsService), 'toastrError');
    create();
    (el().querySelector('[data-testid="recent-remove"]') as HTMLButtonElement).click();
    expect(history.removeRecentSearch).toHaveBeenCalledWith(2);
    expect(component.recentSearches.map(x => x.id)).toEqual([1]);
    component.removeRecent(component.recentSearches[0]);
    expect(component.recentSearches.map(x => x.id)).toEqual([1]);
    expect(toast).toHaveBeenCalled();
  });

  it('Clear all asks first and only clears when confirmed', async () => {
    history.clearRecentSearches.and.returnValue(of({ success: true }));
    const confirm = spyOn(TestBed.inject(NotificationsService), 'popupWarning').and.returnValues(
      Promise.resolve({ value: false }) as any, Promise.resolve({ value: true }) as any);
    create();
    component.clearRecent(); await fixture.whenStable();
    expect(history.clearRecentSearches).not.toHaveBeenCalled();
    expect(component.recentSearches.length).toBe(2);
    component.clearRecent(); await fixture.whenStable();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(history.clearRecentSearches).toHaveBeenCalledTimes(1);
    expect(component.recentSearches).toEqual([]);
  });

  it('shows an error state with Try again', () => {
    history.getRecentSearches.and.returnValues(throwError(() => ({ status: 500 })), of({ data: [r(5, 'php')] }));
    create();
    expect(component.recentError).toBeTrue();
    expect(el().textContent).toContain("Couldn't load your recent searches.");
    component.loadRecentSearches();
    expect(component.recentSearches.map(x => x.keyword)).toEqual(['php']);
  });
});
