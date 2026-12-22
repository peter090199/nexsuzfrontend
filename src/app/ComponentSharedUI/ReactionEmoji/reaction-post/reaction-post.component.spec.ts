import { of } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatDialogRef } from '@angular/material/dialog';
import { ReactionPostComponent } from './reaction-post.component';

describe('ReactionPostComponent', () => {
  let component: ReactionPostComponent;
  let fixture: ComponentFixture<ReactionPostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ ReactionPostComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ReactionPostComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('LinkedIn-style rows: the whole row opens the profile, with headline and reaction badge', () => {
    sessionStorage.setItem('role', 'DEF-USERS');
    const close = spyOn(TestBed.inject(MatDialogRef), 'close');
    component.isLoading = false;
    component.react = [
      { reaction: 'Like', count: 1, person: [{ code: 77, fullname: 'Ana Reyes', profession: 'Nurse' }] },
      { reaction: 'Love', count: 1, person: [{ code: 78, fullname: 'Ben Cruz', profession: null }] },
    ];
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const rows = () => Array.from(el.querySelectorAll('.rx-person')) as HTMLAnchorElement[];
    expect(rows().map(a => a.getAttribute('href'))).toEqual(['/DEF-USERS/profile/77', '/DEF-USERS/profile/78']);
    expect(rows()[0].querySelector('.rx-headline')!.textContent).toBe('Nurse');
    expect(rows()[1].querySelector('.rx-headline')).toBeNull();
    expect(rows()[1].querySelector('.rx-badge')!.textContent).toBe('❤️');
    expect(Array.from(el.querySelectorAll('.rx-tab')).map(t => t.textContent!.replace(/\s+/g, '')))
      .toEqual(['All2', '👍1', '❤️1']);

    // a reaction tab shows only that reaction
    (el.querySelectorAll('.rx-tab')[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rows().map(a => a.querySelector('.rx-name')!.textContent)).toEqual(['Ben Cruz']);

    rows()[0].click();
    expect(close).toHaveBeenCalled();
    sessionStorage.removeItem('role');
  });
});

describe('ReactionPostComponent dialog size', () => {
  it('is 600px wide on desktop wherever it is opened from', async () => {
    const ref = { close: () => { }, afterClosed: () => of(undefined), updateSize: jasmine.createSpy('updateSize') };
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [ReactionPostComponent],
      providers: [{ provide: MatDialogRef, useValue: ref }]
    }).compileComponents();
    TestBed.createComponent(ReactionPostComponent);
    expect(ref.updateSize).toHaveBeenCalledWith('600px');
  });
});
