import { BrandingService } from 'src/app/services/Branding/branding.service';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { AutofillEvent } from '@angular/cdk/text-field';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { SigInService } from 'src/app/services/signIn/sig-in.service';
import { GoogleAuthService } from 'src/app/services/google/google-auth.service';
import { FeatureService } from 'src/app/services/AccountPlan/feature.service';
import { SubscriptionService } from 'src/app/services/AccountPlan/subscription.service';
import { PostAuthRedirectService } from 'src/app/services/Jobs/post-auth-redirect.service';
import { forgetSession, rememberSession } from 'src/app/services/signIn/remembered-session';
import { restartIdleClock } from 'src/app/services/inactivity.service';

@Component({
  selector: 'app-sign-in-ui',
  templateUrl: './sign-in-ui.component.html',
  styleUrls: ['./sign-in-ui.component.css']
})
export class SignInUIComponent implements OnInit {
  loginForm!: FormGroup;
  isLoading = false;
  isRedirecting = false;
  passwordVisible = false;
  /** the browser's password manager filled the fields (Chrome hides the values from scripts until the first click) */
  autofilled = false;
  private sessionNoticeShown = false;
  @ViewChild('emailInput') private emailInput?: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput') private passwordInput?: ElementRef<HTMLInputElement>;
  private readonly REMEMBER_KEY = 'nexsuz_remembered_email';

  returnUrl: string | null = null;
  applyTransNo: string | null = null;
  viewPeople = false;

  constructor(public branding: BrandingService, private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private sigInService: SigInService,
    private notificationService: NotificationsService,
    private googleAuth: GoogleAuthService,
    private subscriptionService: SubscriptionService,
    private featureService: FeatureService,
    private postAuth: PostAuthRedirectService
  ) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      if (token) {
        localStorage.setItem('auth_token', token);
        this.router.navigate(['/dashboard']);
      }

      // ?redirect= (public job flow) or ?returnUrl= (guards); only paths inside this app are accepted.
      // Without one, a destination remembered at sign-up (e.g. after the email activation tab) is used.
      const asked = params['redirect'] || params['returnUrl'] || null;
      this.returnUrl = PostAuthRedirectService.isSafe(asked) ? asked : this.postAuth.peek();
      this.applyTransNo = params['applyTransNo'] || null;
      this.viewPeople = params['view'] === 'people';
      // signed out by the 30-minute inactivity rule (InactivityService)
      if (params['session'] === 'expired' && !this.sessionNoticeShown) {
        this.sessionNoticeShown = true;
        this.notificationService.toastPopUpError('You were signed out after 30 minutes of inactivity. Please sign in again.');
      }
    });

    const rememberedEmail = this.getRememberedEmail();

    this.loginForm = this.fb.group({
      email: [rememberedEmail, [Validators.required, Validators.email]],
      password: ['', [
        Validators.required,
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,}$/)
      ]],
      rememberMe: [!!rememberedEmail]
    });
  }

  // Only the email is ever persisted - never the password.
  private getRememberedEmail(): string {
    try {
      return localStorage.getItem(this.REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  }

  private saveRememberedEmail(email: string, remember: boolean): void {
    try {
      if (remember) {
        localStorage.setItem(this.REMEMBER_KEY, email);
      } else {
        localStorage.removeItem(this.REMEMBER_KEY);
      }
    } catch { /* storage unavailable - ignore */ }
  }

  /** "Sign up" keeps the destination; coming from a job, it opens the Individual / Job Seeker sign-up */
  get signUpParams(): Record<string, string> {
    if (!this.returnUrl) { return {}; }
    return this.returnUrl.startsWith('/jobs/') ? { role: 'individual', redirect: this.returnUrl } : { returnUrl: this.returnUrl };
  }

  get emailCtrl() { return this.loginForm.get('email'); }
  get passwordCtrl() { return this.loginForm.get('password'); }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  /** cdkAutofill: keep Sign in clickable while autofilled values are still hidden from the form */
  onAutofill(event: AutofillEvent): void {
    if (event.isAutofilled) { this.autofilled = true; }
  }

  /**
   * Browser autofill can leave the form controls empty (Chrome exposes autofilled values only after a user
   * gesture, without another input event). On submit - a gesture - copy what the fields really show into the form.
   * Only non-empty values are copied, so the form never wipes what the browser filled.
   */
  private syncAutofilledValues(): void {
    const pairs: Array<[ElementRef<HTMLInputElement> | undefined, string]> = [
      [this.emailInput, 'email'], [this.passwordInput, 'password']
    ];
    for (const [ref, name] of pairs) {
      const value = ref?.nativeElement?.value;
      const ctrl = this.loginForm.get(name);
      if (ctrl && value && value !== ctrl.value) {
        ctrl.setValue(value);
        ctrl.markAsDirty();
      }
    }
  }

  onSubmit(): void {
    if (this.isLoading || this.isRedirecting) return;
    this.syncAutofilledValues();
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    // send with the password masked: password managers read the field as a password when the login succeeds
    this.passwordVisible = false;
    this.isLoading = true;
    const { email, password, rememberMe } = this.loginForm.value;

    this.sigInService.signin(email, password).subscribe({
      next: (res: any) => {
        this.isLoading = false;

        if (!res || !res.success) {
          this.notificationService.toastPopUpError(res?.message || 'Login failed');
          return;
        }

        this.saveRememberedEmail(email, !!rememberMe);

        // Save session
        restartIdleClock();   // before the token: the first calls must not report an old visit's idle time
        sessionStorage.setItem('token', res.token);
        sessionStorage.setItem('role', res.role);
        // the account code is needed to tell "my own profile" from someone else's on every page, for every role
        if (res.code !== undefined && res.code !== null) { sessionStorage.setItem('code', String(res.code)); }
        sessionStorage.setItem('is_online', String(res.is_online ?? true));
        // Remember me: keep this session (the token, never the password) across browser restarts; unchecked = this tab only
        if (rememberMe) { rememberSession(); } else { forgetSession(); }
        localStorage.setItem('chatmessages', 'true');
        // what this account's plan includes: asked for right away, shared by every guard and menu that needs it
        this.featureService.invalidate();
        this.featureService.refresh();

        // Came from a public job page ("Apply now" / "Save"): go back there for every role. The job page itself
        // tells employers and administrators that they can't apply.
        if (this.returnUrl && this.returnUrl.startsWith('/jobs/')) {
          const target = this.postAuth.consume(this.returnUrl)!;
          this.isRedirecting = true;
          setTimeout(() => this.router.navigateByUrl(target), 1200);
          return;
        }

        // DEF-CLIENT always lands on the dashboard (job-seeker shortcuts below don't apply to recruiters)
        if (res.role === 'DEF-CLIENT') {
          this.redirectUser(res.role);
          return;
        }

        // Came from "Apply Now" -> go straight back to that job
        if (this.applyTransNo) {
          this.redirectTo([`/${res.role}/apply-job`, this.applyTransNo]);
          return;
        }

        // Came from "People" on the landing page -> open the people search
        if (this.viewPeople) {
          this.redirectTo([`/${res.role}/search`], { type: 'people' });
          return;
        }

        // Came from some other protected page -> go back there
        if (this.returnUrl) {
          this.isRedirecting = true;
          const target = this.postAuth.consume(this.returnUrl)!;
          setTimeout(() => this.router.navigateByUrl(target), 1200);
          return;
        }

        // DEF-USERS go straight to their Dashboard, with or without a plan (plan-limited actions ask to upgrade when used)

        // Load features, then redirect by role
        this.featureService.refresh().subscribe(() => this.redirectUser(res.role));
      },

      error: (err) => {
        this.isLoading = false;
        const errorMsg = err.status === 401
          ? err.error?.message || 'Invalid email or password'
          : err.message || 'Something went wrong';
        this.notificationService.toastPopUpError(errorMsg);
      }
    });
  }

  private redirectUser(role: string): void {
    const routes: Record<string, string> = {
      'DEF-CLIENT': '/DEF-CLIENT/client-dashboard',
      'DEF-ADMIN': '/DEF-ADMIN/admin-dashboard',
      'DEF-MASTERADMIN': '/DEF-MASTERADMIN/admin-dashboard',
      'DEF-USERS': '/DEF-USERS/dashboard'
    };
    this.redirectTo([routes[role] || '/homepage']);
  }

  private redirectTo(commands: any[], queryParams?: any): void {
    this.isRedirecting = true;
    setTimeout(() => this.router.navigate(commands, queryParams ? { queryParams } : {}), 1200);
  }

  signInWithGoogle(): void {
    this.googleAuth.loginWithGoogle();
  }
}