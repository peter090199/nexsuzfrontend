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
