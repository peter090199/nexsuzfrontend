import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SignInUIComponent } from './sign-in-ui.component';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { SigInService } from 'src/app/services/signIn/sig-in.service';

describe('SignInUIComponent', () => {
  let component: SignInUIComponent;
  let fixture: ComponentFixture<SignInUIComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ SignInUIComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SignInUIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('SignInUIComponent returning to a public job', () => {
  afterEach(() => { localStorage.removeItem('nx_post_auth_redirect'); sessionStorage.clear(); });

  async function signIn(params: Record<string, string>, role: string) {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [SignInUIComponent],
      providers: [{ provide: ActivatedRoute, useValue: { queryParams: of(params) } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(SignInUIComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(TestBed.inject(SigInService), 'signin').and.returnValue(of({ success: true, token: 't', role, code: 1 }));
    fixture.componentInstance.loginForm.setValue({ email: 'a@b.test', password: 'Aa1!aaaa', rememberMe: false });
    jasmine.clock().install();
    fixture.componentInstance.onSubmit();
    jasmine.clock().tick(1300);
    jasmine.clock().uninstall();
    return router;
  }

  it('a job seeker goes back to the job application', async () => {
    const router = await signIn({ redirect: '/jobs/dev-tr-000007/apply' }, 'DEF-USERS');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/jobs/dev-tr-000007/apply');
  });

  it('an employer also returns to the job page (which tells them they cannot apply), not the dashboard', async () => {
    const router = await signIn({ redirect: '/jobs/dev-tr-000007/apply' }, 'DEF-CLIENT');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/jobs/dev-tr-000007/apply');
  });

  it('uses the destination remembered at sign-up when the activation tab lost the address', async () => {
    localStorage.setItem('nx_post_auth_redirect', JSON.stringify({ url: '/jobs/x-tr-1/apply', at: Date.now() }));
    const router = await signIn({}, 'DEF-USERS');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/jobs/x-tr-1/apply');
    expect(localStorage.getItem('nx_post_auth_redirect')).toBeNull();
  });

  it('never follows an outside address', async () => {
    const router = await signIn({ redirect: '//evil.example' }, 'DEF-USERS');
    expect(router.navigateByUrl).not.toHaveBeenCalledWith('//evil.example');
  });
});

describe('SignInUIComponent password manager + Remember me', () => {
  let fixture: ComponentFixture<SignInUIComponent>;
  let signin: jasmine.Spy;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [SignInUIComponent],
      providers: [{ provide: ActivatedRoute, useValue: { queryParams: of({}) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(SignInUIComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    signin = spyOn(TestBed.inject(SigInService), 'signin').and.returnValue(of({ success: true, token: 'tok', role: 'DEF-ADMIN', code: 7 }));
  });
  afterEach(() => {
    sessionStorage.clear();
    localStorage.removeItem('nexsuz_remembered_session');
    localStorage.removeItem('nexsuz_remembered_email');
  });

  function input(id: string): HTMLInputElement {
    return fixture.nativeElement.querySelector('#' + id);
  }

  it('marks the fields up for password managers', () => {
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(form.getAttribute('method')).toBe('post');
    expect(input('signin-email').getAttribute('name')).toBe('email');
    expect(input('signin-email').getAttribute('autocomplete')).toBe('username');
    expect(input('signin-email').type).toBe('email');
    expect(input('signin-password').getAttribute('name')).toBe('password');
    expect(input('signin-password').getAttribute('autocomplete')).toBe('current-password');
    expect(input('signin-password').type).toBe('password');
  });

  it('signs in with values the browser autofilled but never reported to the form', () => {
    input('signin-email').value = 'saved@b.test';        // as Chrome leaves it: no input event reached Angular
    input('signin-password').value = 'Aa1!aaaa';
    fixture.componentInstance.onAutofill({ target: input('signin-password'), isAutofilled: true });
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type=submit]');
    expect(button.disabled).toBeFalse();
    fixture.componentInstance.onSubmit();
    expect(signin).toHaveBeenCalledWith('saved@b.test', 'Aa1!aaaa');
  });

  it('masks the password again when it is sent', () => {
    fixture.componentInstance.togglePasswordVisibility();
    fixture.componentInstance.loginForm.setValue({ email: 'a@b.test', password: 'Aa1!aaaa', rememberMe: false });
    fixture.componentInstance.onSubmit();
    expect(fixture.componentInstance.passwordVisible).toBeFalse();
  });

  it('Remember me keeps the session token (never the password) for the next visit', () => {
    fixture.componentInstance.loginForm.setValue({ email: 'a@b.test', password: 'Aa1!aaaa', rememberMe: true });
    fixture.componentInstance.onSubmit();
    const kept = localStorage.getItem('nexsuz_remembered_session')!;
    expect(JSON.parse(kept)).toEqual({ token: 'tok', role: 'DEF-ADMIN', code: '7', is_online: 'true' });
    expect(kept).not.toContain('Aa1!aaaa');
  });

  it('starts the inactivity clock again, so an old visit does not end the new session', () => {
    localStorage.setItem('nx_last_activity', String(Date.now() - 24 * 60 * 60 * 1000));
    fixture.componentInstance.loginForm.setValue({ email: 'a@b.test', password: 'Aa1!aaaa', rememberMe: false });
    fixture.componentInstance.onSubmit();
    expect(Date.now() - Number(localStorage.getItem('nx_last_activity'))).toBeLessThan(5000);
    localStorage.removeItem('nx_last_activity');
  });

  it('without Remember me nothing outlives the tab, and an older remembered session is dropped', () => {
    localStorage.setItem('nexsuz_remembered_session', JSON.stringify({ token: 'old' }));
    fixture.componentInstance.loginForm.setValue({ email: 'a@b.test', password: 'Aa1!aaaa', rememberMe: false });
    fixture.componentInstance.onSubmit();
    expect(localStorage.getItem('nexsuz_remembered_session')).toBeNull();
    expect(sessionStorage.getItem('token')).toBe('tok');
  });
});
