import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { Subject, of, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ProfileActivityComponent, ActivityItem } from './profile-activity.component';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';

const item = (over: Partial<ActivityItem> = {}): ActivityItem => ({
  id: 'co-000000000001', type: 'comment', sub: 'comment', at: new Date().toISOString(), text: 'commented on Ben T’s post',
  excerpt: 'Nice', extra: null, post_uuid: 'b8a4c2f0-1111-4222-8333-944455556666',
  person: { code: 22, fullname: 'Ben T', photo_pic: null }, actor: { code: 11, fullname: 'Ana T', photo_pic: null }, own: false, ...over,
});

describe('ProfileActivityComponent', () => {
  let fixture: ComponentFixture<ProfileActivityComponent>;
  let component: ProfileActivityComponent;
  let api: jasmine.Spy;
  let router: jasmine.SpyObj<Router>;
  let query: Record<string, string>;

  const create = () => {
    fixture = TestBed.createComponent(ProfileActivityComponent);
    component = fixture.componentInstance;
    component.code = '11';
    fixture.detectChanges();
  };

  beforeEach(async () => {
    query = {};
    router = jasmine.createSpyObj('Router', ['navigate']);
    api = jasmine.createSpy('getProfileActivity').and.returnValue(of({ data: [item()], meta: { next_cursor: null } }));
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ProfileActivityComponent],
      providers: [
        { provide: ProfileService, useValue: { getProfileActivity: api } },
        { provide: SharedRoutinesService, useValue: { getProfileRoute: (c: string) => ['/DEF-USERS/profile', c] } },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useFactory: () => ({ snapshot: { queryParamMap: convertToParamMap(query) } }) },
      ],
    }).compileComponents();
  });

  it('keeps the existing post feed for Posts with no search, without asking the server', () => {
    create();
    expect(component.feedMode).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-private-post')).not.toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it('a filter asks the server for that kind and lists the items', () => {
    create();
    component.setFilter('comments');
    fixture.detectChanges();
    expect(api).toHaveBeenCalledWith('11', 'comments', '');
    expect(fixture.nativeElement.querySelectorAll('[data-testid="activity-item"]').length).toBe(1);
    expect(fixture.nativeElement.querySelector('app-private-post')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { activity: 'comments', aq: null }, replaceUrl: true }));
  });

  it('search is debounced, sent to the server once, and remembered in the address', (done) => {
    create();
    component.search.setValue('L'); component.search.setValue('La'); component.search.setValue('Laravel');
    expect(api).not.toHaveBeenCalled();
    setTimeout(() => {
      expect(api).toHaveBeenCalledTimes(1);
      expect(api).toHaveBeenCalledWith('11', 'posts', 'Laravel');
      expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { activity: null, aq: 'Laravel' } }));
      done();
    }, 450);
  });

  it('restores filter and search when coming back', () => {
    query = { activity: 'reactions', aq: 'design' };
    create();
    expect(component.filter).toBe('reactions');
    expect(component.search.value).toBe('design');
    expect(api).toHaveBeenCalledWith('11', 'reactions', 'design');
  });

  it('a newer request replaces the one still running', () => {
    const slow = new Subject<any>();
    api.and.returnValues(slow, of({ data: [item({ id: 're-000000000002', type: 'reaction' })], meta: {} }));
    create();
    component.setFilter('comments');
    component.setFilter('reactions');
    slow.next({ data: [item()], meta: {} });                     // the outdated answer arrives late: ignored
    expect(component.items.map(i => i.type)).toEqual(['reaction']);
  });

  it('View post and View profile open the right post and the other person, not the viewer', () => {
    create();
    component.setFilter('all');
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="activity-view-profile"]').click();
    expect(router.navigate).toHaveBeenCalledWith(['/DEF-USERS/profile', '22']);
    component.open(component.items[0]);
    expect(router.navigate).toHaveBeenCalledWith(['/p', 'b8a4c2f0-1111-4222-8333-944455556666']);
  });

  it('loads more with the cursor without duplicates; job applications only for the owner', () => {
    api.and.returnValues(of({ data: [item()], meta: { next_cursor: 'c1' } }),
      of({ data: [item(), item({ id: 'co-000000000003' })], meta: { next_cursor: null } }));
    create();
    component.setFilter('comments');
    component.loadMore();
    expect(api.calls.mostRecent().args).toEqual(['11', 'comments', '', 'c1']);
    expect(component.items.map(i => i.id)).toEqual(['co-000000000001', 'co-000000000003']);
    expect(component.nextCursor).toBeNull();
    expect(component.visibleFilters.some(f => f.key === 'jobs')).toBeFalse();
    component.isOwner = true;
    expect(component.visibleFilters.some(f => f.key === 'jobs')).toBeTrue();
  });

  it('shows the private and error states', () => {
    api.and.returnValues(throwError(() => ({ status: 403 })), throwError(() => ({ status: 500 })));
    create();
    component.setFilter('all');
    expect(component.restricted).toBeTrue();
    component.setFilter('shares');
    expect(component.error).toBeTrue();
    expect(component.restricted).toBeFalse();
  });
});
