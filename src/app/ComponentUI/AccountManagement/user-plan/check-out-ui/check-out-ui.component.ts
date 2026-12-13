import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { finalize, take } from 'rxjs/operators';

import { UserPlanService } from 'src/app/services/AccountPlan/user-plan.service';
import { FeatureService } from 'src/app/services/AccountPlan/feature.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { TermsModalComponent } from 'src/app/TermsModal/terms-modal/terms-modal.component';
import { PrivacyComponent } from 'src/app/TermsModal/privacy/privacy.component';

/** A payment method exactly as the API offers it (only switched-on, configured methods are ever returned). */
export interface CheckoutMethod {
  value: string;                 // gcash_qr | paymongo_gcash | paymongo_qrph | paymongo_card
  gateway: 'manual' | 'paymongo';
  label: string;
  manual: boolean;
  instructions?: string;
  test_mode?: boolean;
  gcash?: { qr_url: string; account_name: string; account_number: string | null; instructions: string };
}

/**
 * Checkout for /DEF-USERS/checkout/:planId and /DEF-CLIENT/checkout/:planId.
 * Plan, features, price and payment methods all come from GET account-plan/checkout/{planId}; the server checks the
 * plan belongs to the signed-in account type and computes the amount. Nothing here is proof of payment:
 *  - GCash QR: reference + proof → PENDING until an administrator verifies it
 *  - PayMongo: redirect to PayMongo; on return the server asks PayMongo for the real status
 */
@Component({
  selector: 'app-check-out-ui',
  templateUrl: './check-out-ui.component.html',
  styleUrls: ['./check-out-ui.component.css']
})
export class CheckOutUIComponent implements OnInit, OnDestroy {

  details: any = null;
  /** kept for the template's existing bindings */
  plan: any = null;
  planId: string | null = null;
  account: any = null;

  isLoading = false;
  planNotFound = false;
  planUnavailableReason = '';
  isSubmitting = false;
  isSuccess = false;
  successData: any = null;
  /** a paid plan was submitted and is waiting (administrator verification or PayMongo confirmation) */
  isPending = false;
  referenceNo = '';
  proofFile: File | null = null;
  proofError = '';
  errorMessage = '';

  selectedPayment: string | null = null;
  agreed = false;
  submitted = false;

  /** coming back from PayMongo: the payment being checked with the server */
  returnPayment: any = null;
  checkingReturn = false;
  private pollTimer: any = null;
  private polls = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private userPlanService: UserPlanService,
    private featureService: FeatureService,
    private notification: NotificationsService,
    public sharedService: SharedRoutinesService
  ) { }

  ngOnInit(): void {
    this.loadAccount();
    this.route.paramMap.subscribe(params => {
      this.planId = params.get('planId');
      this.reset();
      if (!this.planId) {
        this.planNotFound = true;
        return;
      }
      this.loadPlan(this.planId);
    });
    // back from PayMongo (?payment=ID&result=success|cancel): the server, not this URL, says whether it was paid
    const pid = Number(this.route.snapshot.queryParamMap.get('payment'));
    if (pid > 0) { this.checkReturn(pid); }
  }

  ngOnDestroy(): void {
    clearTimeout(this.pollTimer);
  }

  private reset(): void {
    this.details = null;
    this.plan = null;
    this.planNotFound = false;
    this.planUnavailableReason = '';
    this.isSuccess = false;
    this.errorMessage = '';
    this.selectedPayment = null;
  }

  /* ---------- server values ---------- */

  get methods(): CheckoutMethod[] { return this.details?.methods || []; }
  get selectedMethod(): CheckoutMethod | null { return this.methods.find(m => m.value === this.selectedPayment) || null; }
  get price(): number { return Number(this.details?.pricing?.price ?? 0); }
  get discount(): number { return Number(this.details?.pricing?.discount ?? 0); }
  get tax(): number { return Number(this.details?.pricing?.tax ?? 0); }
  get total(): number { return Number(this.details?.pricing?.total ?? 0); }
  get isFree(): boolean { return !!this.details && this.price === 0; }
  get billingLabel(): string { return this.details?.plan?.billing === 'yearly' ? 'Yearly' : 'Monthly'; }
  get openPayment(): any { return this.details?.open_payment || null; }

  get periodEnd(): Date {
    const d = new Date();
    if (this.details?.plan?.billing === 'yearly') { d.setFullYear(d.getFullYear() + 1); } else { d.setMonth(d.getMonth() + 1); }
    return d;
  }

  get accountName(): string {
    const a = this.account;
    if (!a) { return ''; }
    return a.fullname || [a.fname, a.lname].filter(Boolean).join(' ') || a.username || '';
  }

  get paymentInvalid(): boolean { return !this.isFree && !this.selectedMethod; }
  get isManual(): boolean { return !!this.selectedMethod?.manual; }

  /** same rule as the API: 4–100 letters, digits, spaces, "-" or "/" */
  get referenceInvalid(): boolean {
    return this.isManual && !/^[A-Za-z0-9\-\/ ]{4,100}$/.test(this.referenceNo.trim());
  }
  get proofInvalid(): boolean { return this.isManual && !this.proofFile; }
  get agreementInvalid(): boolean { return !this.agreed; }

  /* ---------- actions ---------- */

  selectPayment(value: string): void {
    this.selectedPayment = value;
    this.errorMessage = '';
  }

  onProof(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0] || null;
    this.proofError = '';
    this.proofFile = null;
    if (!file) { return; }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.proofError = 'Use a PNG, JPG or WEBP image.';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.proofError = 'The image must be 5 MB or smaller.';
      return;
    }
    this.proofFile = file;
  }

  openTerms(): void {
    this.dialog.open(TermsModalComponent, { data: { title: 'Terms of Use', content: '' }, width: '80%', maxWidth: '600px' });
  }

  openPrivacy(): void {
    this.dialog.open(PrivacyComponent, { data: { title: 'Data Privacy Policy', content: '' }, width: '80%', maxWidth: '600px' });
  }

  viewPlans(): void {
    this.router.navigateByUrl('/');
  }

  goToDashboard(): void {
    const role = sessionStorage.getItem('role') || 'DEF-USERS';
    this.router.navigateByUrl(`/${role}/home`);
  }

  subscribe(): void {
    if (this.isSubmitting || this.isSuccess) { return; }
    this.submitted = true;
    this.errorMessage = '';
    if (!this.details) {
      this.errorMessage = 'Plan not found.';
      return;
    }
    if (this.paymentInvalid || this.referenceInvalid || this.proofInvalid || this.agreementInvalid) { return; }

    this.isSubmitting = true;
    let request$;
    if (this.isFree) {
      request$ = this.userPlanService.activateFreePlan();
    } else if (this.isManual) {
      const form = new FormData();
      form.append('planId', this.details.plan.planId);
      form.append('payment_method', this.selectedPayment as string);
      form.append('reference_no', this.referenceNo.trim());
      form.append('proof', this.proofFile as File);
      request$ = this.userPlanService.submitManualPayment(form);
    } else {
      request$ = this.userPlanService.upgradePlan({ planId: this.details.plan.planId, payment_method: this.selectedPayment });
    }

    request$.pipe(take(1), finalize(() => this.isSubmitting = false)).subscribe({
      next: (res: any) => {
        if (!res?.success) {
          this.errorMessage = res?.message || 'Unable to complete your subscription.';
          return;
        }
        if (res.redirect) {
          // PayMongo's hosted checkout (https only: the URL comes from PayMongo through our server)
          if (/^https:\/\//.test(res.redirect)) {
            window.location.href = res.redirect;
          } else {
            this.errorMessage = 'The payment page could not be opened.';
          }
          return;
        }
        this.successData = res.data || null;
        this.isSuccess = true;
        this.isPending = !!res.pending;
        this.notification.toastrSuccess(res.message || 'Subscription activated successfully.');
        if (!this.isPending) { this.featureService.refresh().subscribe(); }
      },
      error: (err) => {
        const e = err?.error;
        this.errorMessage = e?.errors ? (Object.values(e.errors) as any[])[0]?.[0] : (e?.message || 'Something went wrong. Please try again.');
      }
    });
  }

  /** Asks the server (which asks PayMongo) for the payment's status, a few times while PayMongo settles it. */
  private checkReturn(id: number): void {
    this.checkingReturn = true;
    this.userPlanService.paymentStatus(id).pipe(take(1)).subscribe({
      next: (res: any) => {
        this.returnPayment = res?.data || null;
        const status = this.returnPayment?.status;
        if (status === 'verified') {
          this.checkingReturn = false;
          this.featureService.refresh().subscribe();
        } else if (status === 'awaiting_payment' && this.polls++ < 10) {
          this.pollTimer = setTimeout(() => this.checkReturn(id), 3000);
        } else {
          this.checkingReturn = false;
        }
      },
      error: () => { this.checkingReturn = false; this.returnPayment = { status: 'unknown' }; }
    });
  }

  dismissReturn(): void {
    clearTimeout(this.pollTimer);
    this.returnPayment = null;
    this.checkingReturn = false;
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    if (this.planId) { this.loadPlan(this.planId); }
  }

  /* ---------- private ---------- */

  private loadAccount(): void {
    this.userPlanService.getCurrentUser().pipe(take(1)).subscribe({
      next: (u: any) => this.account = u,
      error: () => this.account = null
    });
  }

  private loadPlan(planId: string): void {
    this.isLoading = true;
    this.userPlanService.checkoutDetails(planId)
      .pipe(take(1), finalize(() => this.isLoading = false))
      .subscribe({
        next: (res: any) => {
          if (res?.success && res.data) {
            this.details = res.data;
            this.plan = res.data.plan;
            if (!res.data.can_purchase) {
              this.planUnavailableReason = res.data.blocked_reason || '';
            }
            if (this.methods.length === 1) { this.selectedPayment = this.methods[0].value; }
          } else {
            this.planNotFound = true;
          }
        },
        error: (err) => {
          this.planUnavailableReason = err?.status === 404 ? '' : (err?.error?.message || '');
          this.planNotFound = true;
        }
      });
  }
}
