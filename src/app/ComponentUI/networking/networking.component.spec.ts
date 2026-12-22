import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NetworkingComponent } from './networking.component';

describe('NetworkingComponent', () => {
  let component: NetworkingComponent;
  let fixture: ComponentFixture<NetworkingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ NetworkingComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NetworkingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('header tabs (Manage my network)', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const shown = (id: string) => !(el().querySelector('[data-testid="net-panel-' + id + '"]') as HTMLElement).hidden;
    const click = (key: string) => { (el().querySelector('[data-testid="net-tab-' + key + '"]') as HTMLButtonElement).click(); fixture.detectChanges(); };

    it('sits at the top as a tab bar, with no left sidebar any more', () => {
      expect(el().querySelector('.mynet-tabs [role="tablist"]')).not.toBeNull();
      expect(el().querySelector('.mynet-left')).toBeNull();
      expect(el().querySelector('[data-testid="net-tab-all"]')!.getAttribute('aria-selected')).toBe('true');
    });

    it('All shows every panel; Invitations and People you may know show only theirs (the rest stay loaded)', () => {
      expect(['invites', 'people', 'recent'].every(shown)).toBeTrue();
      click('invites');
      expect(shown('invites')).toBeTrue();
      expect(shown('people')).toBeFalse();
      expect(shown('recent')).toBeFalse();
      expect(el().querySelector('[data-testid="net-panel-people"] app-user-and-recruiter')).not.toBeNull();
      click('people');
      expect(shown('invites')).toBeFalse();
      expect(shown('people')).toBeTrue();
      expect(shown('recent')).toBeTrue();
      click('all');
      expect(['invites', 'people', 'recent'].every(shown)).toBeTrue();
    });

    it('shows the counts on the tabs', () => {
      component.peopleInvites = [{}, {}];
      component.cnt = 7;
      fixture.detectChanges();
      expect(el().querySelector('[data-testid="net-tab-invites"] .count')!.textContent!.trim()).toBe('2');
      expect(el().querySelector('[data-testid="net-tab-people"] .count')!.textContent!.trim()).toBe('7');
    });
  });
});
