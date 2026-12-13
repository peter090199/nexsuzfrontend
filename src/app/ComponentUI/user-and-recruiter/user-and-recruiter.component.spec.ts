import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { UserAndRecruiterComponent } from './user-and-recruiter.component';
import { ClientsService } from 'src/app/services/Networking/clients.service';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { PersonCardComponent } from 'src/app/ComponentSharedUI/person-card/person-card.component';

const person = (code: number, over: any = {}) => ({ code, fullname: 'P' + code, profession: 'Dev', reason: 'You have similar professional skills',
  follow_status: 'not_following', role_code: 'DEF-USERS', ...over });
const page = (codes: number[], more: boolean, cursor = 'c2', count = 25) =>
  of({ success: true, count, data: codes.map(c => person(c)), meta: { has_more: more, next_cursor: more ? cursor : null } });

describe('UserAndRecruiterComponent (People you may know)', () => {
  let component: UserAndRecruiterComponent;
  let fixture: ComponentFixture<UserAndRecruiterComponent>;
  let api: jasmine.Spy;
  let svc: ClientsService;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [UserAndRecruiterComponent, PersonCardComponent]
    }).compileComponents();
    svc = TestBed.inject(ClientsService);
    api = spyOn(svc, 'getPeopleyoumayknow').and.returnValue(page([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], true));
    fixture = TestBed.createComponent(UserAndRecruiterComponent);
    component = fixture.componentInstance;
  });

  it('loads the first 10 once, shows no placeholder cards, and reports the total', () => {
    const recent = spyOn(svc, 'getPeopleRecentActivity');
    let total = 0;
    component.countChange.subscribe(n => total = n);
    fixture.detectChanges();

    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith();
    expect(recent).not.toHaveBeenCalled();                                   // its own panel loads it
    expect(el().querySelectorAll('app-person-card').length).toBe(10);
    expect(el().querySelector('.pc-skeleton')).toBeNull();
    expect(el().querySelectorAll('.pc-dismiss').length).toBe(10);           // Remove suggestion on every card
    expect(el().textContent).toContain('You have similar professional skills');
    expect(total).toBe(25);
    expect(el().querySelector('.pymk-more button')).not.toBeNull();
  });

  it('Load more appends the next 10 with the cursor, never repeats a card, and stops at the end', () => {
    fixture.detectChanges();
    api.and.returnValue(page([10, 11, 12], false));                          // 10 again: must not show twice
    component.loadMore();
    fixture.detectChanges();

    expect(api.calls.mostRecent().args).toEqual(['c2']);
    expect(component.people.map(p => p.code)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(component.hasMoreData).toBeFalse();
    expect(el().querySelector('.pymk-more')).toBeNull();
    component.loadMore();
    expect(api).toHaveBeenCalledTimes(2);                                    // nothing more to ask for
  });

  it('"No data found" only after an empty answer, never while loading', () => {
    api.and.returnValue(of({ success: true, count: 0, data: [], meta: { has_more: false, next_cursor: null } }));
    expect(el().querySelector('.no-data')).toBeNull();
    fixture.detectChanges();
    expect(el().querySelector('.no-data')!.textContent).toContain('No data found');
  });

  it('an API error says so and does not break the page', () => {
    api.and.returnValue(throwError(() => ({ status: 500 })));
    spyOn(console, 'error');
    spyOn(TestBed.inject(NotificationsService), 'toastrError');
    fixture.detectChanges();
    expect(el().querySelector('.no-data')!.textContent).toContain('could not be loaded');
  });

  it('Remove suggestion takes the card away only after the server confirms', () => {
    fixture.detectChanges();
    const dismiss = spyOn(svc, 'dismissSuggestion').and.returnValue(of({ success: true }));
    component.dismiss(component.people[2]);
    expect(dismiss).toHaveBeenCalledWith('3');
    expect(component.people.map(p => p.code)).not.toContain(3);
    expect(component.cnt).toBe(24);

    dismiss.and.returnValue(throwError(() => ({ error: { message: 'nope' } })));
    spyOn(TestBed.inject(NotificationsService), 'toastrError');
    component.dismiss(component.people[0]);
    expect(component.people[0].code).toBe(1);                               // still there: the server said no
  });

  it('Connect shows Pending only from the server answer', async () => {
    fixture.detectChanges();
    spyOn(TestBed.inject(NotificationsService), 'popupWarning').and.returnValue(Promise.resolve({ value: true }) as any);
    spyOn(TestBed.inject(NotificationsService), 'toastrSuccess');
    spyOn(TestBed.inject(ProfileService), 'AddFollow').and.returnValue(of({ status: true, follow_status: 'pending', follow_id: 77 }));
    component.AddConnect('4' as any, 'P4', 'not_following', 0);
    await Promise.resolve(); await Promise.resolve();
    const p4 = component.people.find(p => String(p.code) === '4');
    // codes from the API are numbers: the update must still find the card
    expect(p4.follow_status).toBe('pending');
    expect(p4.id).toBe(77);
  });
});
