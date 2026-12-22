import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HomesectionComponent } from './homesection.component';
import { clearSessionAfterLogout } from 'src/app/services/Global/session-storage';

describe('HomesectionComponent', () => {
  let component: HomesectionComponent;
  let fixture: ComponentFixture<HomesectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ HomesectionComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HomesectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not replay the intro once it played in this browser session', () => {
    sessionStorage.setItem('nx.intro.v1', '1');
    const again = TestBed.createComponent(HomesectionComponent);
    again.componentInstance.ngOnInit();
    expect(again.componentInstance.introShown).toBeFalse();
    sessionStorage.removeItem('nx.intro.v1');
  });

  it('after logout the landing page skips the Earth intro', () => {
    sessionStorage.removeItem('nx.intro.v1');
    sessionStorage.setItem('token', 'abc');
    clearSessionAfterLogout();                       // what every logout does now
    const after = TestBed.createComponent(HomesectionComponent);
    after.componentInstance.ngOnInit();
    expect(after.componentInstance.introShown).toBeFalse();
    expect(sessionStorage.getItem('token')).toBeNull();
    sessionStorage.removeItem('nx.intro.v1');
  });

  it('Skip intro hands over to the page', () => {
    component.introShown = true;
    component.skipIntro();
    expect(component.introFading).toBeTrue();
  });
});
