import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { PageEvent } from '@angular/material/paginator';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { SubscriberDialogComponent, SubscriberMode } from '../dialogs/subscriber-dialog.component';
import { PaymentEvent, PaymentPage, SubPayment, SubPlan, Subscriber, SubscriberPage, SubscriptionApiService } from '../shared/subscription-api.service';

@Component({
  selector: 'app-user-subscription-monitoring',
  templateUrl: './user-subscription-monitoring.component.html',
  styleUrls: ['./user-subscription-monitoring.component.scss']
})
export class UserSubscriptionMonitoringComponent implements OnInit, OnDestroy {
  rows: Subscriber[] = [];
  plans: SubPlan[] = [];
  counts = { all: 0, active: 0, expired: 0, suspended: 0, expiring_soon: 0 };
  total = 0;
  loading = true;
  error = '';

  search = '';
  planFilter = '';
  statusFilter = '';
  pageIndex = 0;
  pageSize = 8;

  /* payments: a paid plan is activated only when an administrator verifies its payment here */
  payments: SubPayment[] = [];
  pendingCount = 0;
  paymentStatus = 'pending';
  paymentGateway = '';
  paymentTotals: PaymentPage['counts'] | null = null;
  eventsFor: number | null = null;
  events: PaymentEvent[] = [];
  proofUrl: SafeUrl | null = null;
  private proofObjectUrl: string | null = null;
  paymentsLoading = false;
  paymentsError = '';
  busyPayment: number | null = null;
  rejecting: number | null = null;
  rejectReason = '';

  private search$ = new Subject<string>();
  private sub = new Subscription();

  constructor(private api: SubscriptionApiService, private dialog: MatDialog, private snack: MatSnackBar, private sanitizer: DomSanitizer) { }

  ngOnInit(): void {
    this.api.plans().subscribe(p => this.plans = p);
    this.sub.add(this.search$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => { this.pageIndex = 0; this.load(); }));
    this.load();
    this.loadPayments();
  }
  ngOnDestroy(): void { this.sub.unsubscribe(); }

  load(): void {
    this.loading = true; this.error = '';
    this.api.subscribers({
      search: this.search.trim(), plan_id: this.planFilter, status: this.statusFilter,
      page: this.pageIndex + 1, per_page: this.pageSize,
    }).subscribe({
      next: (r: SubscriberPage) => { this.rows = r.data; this.total = r.meta.total; this.counts = r.counts; this.loading = false; },
      error: err => { this.loading = false; this.error = SubscriptionApiService.errorMessage(err, 'Could not load subscribers.'); },
    });
  }

  loadPayments(): void {
    this.paymentsLoading = true; this.paymentsError = '';
    this.api.payments({ status: this.paymentStatus, gateway: this.paymentGateway, per_page: 50 }).subscribe({
      next: (r: PaymentPage) => { this.payments = r.data; this.pendingCount = r.counts.pending; this.paymentTotals = r.counts; this.paymentsLoading = false; },
      error: err => { this.paymentsLoading = false; this.paymentsError = SubscriptionApiService.errorMessage(err, 'Could not load payments.'); },
    });
  }

  verify(p: SubPayment): void {
    if (this.busyPayment) { return; }
    this.busyPayment = p.id;
    this.api.verifyPayment(p.id).subscribe({
      next: (r: any) => { this.busyPayment = null; this.snack.open(r?.message || 'Payment verified.', 'OK', { duration: 2500 }); this.loadPayments(); this.load(); },
      error: err => { this.busyPayment = null; this.snack.open(SubscriptionApiService.errorMessage(err), 'OK', { duration: 4000 }); this.loadPayments(); },
    });
  }

  get role(): string { return sessionStorage.getItem('role') || 'DEF-ADMIN'; }

  /** The buyer's uploaded proof, fetched with the admin's token (it is a private file). */
  showProof(p: SubPayment): void {
    this.api.paymentProof(p.id).subscribe({
      next: blob => {
        this.closeProof();
        this.proofObjectUrl = URL.createObjectURL(blob);
        this.proofUrl = this.sanitizer.bypassSecurityTrustUrl(this.proofObjectUrl);
      },
      error: err => this.snack.open(SubscriptionApiService.errorMessage(err, 'Proof not found.'), 'OK', { duration: 3000 }),
    });
  }

  closeProof(): void {
    if (this.proofObjectUrl) { URL.revokeObjectURL(this.proofObjectUrl); }
    this.proofObjectUrl = null;
    this.proofUrl = null;
  }

  toggleEvents(p: SubPayment): void {
    if (this.eventsFor === p.id) { this.eventsFor = null; return; }
    this.eventsFor = p.id;
    this.events = [];
    this.api.paymentEvents(p.id).subscribe({ next: e => this.events = e, error: () => this.events = [] });
  }

  /** Asks PayMongo (through the API) whether this checkout was paid; activates it if so. */
  sync(p: SubPayment): void {
    if (this.busyPayment) { return; }
    this.busyPayment = p.id;
    this.api.syncPayment(p.id).subscribe({
      next: (r: any) => { this.busyPayment = null; this.snack.open(r?.message || 'Checked.', 'OK', { duration: 2500 }); this.loadPayments(); this.load(); },
      error: err => { this.busyPayment = null; this.snack.open(SubscriptionApiService.errorMessage(err), 'OK', { duration: 4000 }); },
    });
  }

  startReject(p: SubPayment): void { this.rejecting = p.id; this.rejectReason = ''; }

  confirmReject(p: SubPayment): void {
    if (this.busyPayment || this.rejectReason.trim().length < 3) { return; }
    this.busyPayment = p.id;
    this.api.rejectPayment(p.id, this.rejectReason.trim()).subscribe({
      next: (r: any) => { this.busyPayment = null; this.rejecting = null; this.snack.open(r?.message || 'Payment rejected.', 'OK', { duration: 2500 }); this.loadPayments(); },
      error: err => { this.busyPayment = null; this.snack.open(SubscriptionApiService.errorMessage(err), 'OK', { duration: 4000 }); this.loadPayments(); },
    });
  }

  onSearch(): void { this.search$.next(this.search.trim()); }
  filterChanged(): void { this.pageIndex = 0; this.load(); }
  onPage(e: PageEvent): void { this.pageIndex = e.pageIndex; this.pageSize = e.pageSize; this.load(); }
  clear(): void { this.search = ''; this.planFilter = ''; this.statusFilter = ''; this.pageIndex = 0; this.load(); }

  /** mat-table columns (subscribers / payments) */
  readonly subColumns = ['user', 'plan', 'status', 'expires', 'payment', 'actions'];
  readonly payColumns = ['who', 'plan', 'method', 'submitted', 'status', 'actions'];
  readonly payLabels: Record<string, string> = {
    pending: 'Waiting for verification', awaiting_payment: 'Open PayMongo checkout', verified: 'Paid & activated',
    failed: 'Failed', expired: 'Expired', cancelled: 'Cancelled', rejected: 'Rejected', refunded: 'Refunded',
  };
  /** mat-chip colour for a payment status */
  payColor(status: string): 'primary' | 'accent' | 'warn' | undefined {
    return status === 'verified' ? 'primary' : status === 'pending' || status === 'awaiting_payment' ? 'accent'
      : status === 'rejected' || status === 'failed' ? 'warn' : undefined;
  }
  subColor(s: Subscriber): 'primary' | 'accent' | 'warn' | undefined {
    const c = this.pillClass(s);
    return c === 'ok' ? 'primary' : c === 'warn' ? 'accent' : c === 'bad' ? 'warn' : undefined;
  }
  /** the expanded detail row (history / reject reason) of the payments table */
  isOpen = (_: number, p: SubPayment) => this.eventsFor === p.id || this.rejecting === p.id;

  initials(name: string): string { return (name || '?').split(' ').map(x => x[0]).slice(0, 2).join(''); }
  pillClass(s: Subscriber): string {
    return s.status === 'active' ? 'ok' : s.status === 'suspended' || s.status === 'pending' ? 'warn' : s.status === 'none' ? 'muted' : 'bad';
  }

  act(s: Subscriber, mode: SubscriberMode): void {
    this.dialog.open(SubscriberDialogComponent, {
      width: '460px', maxWidth: '95vw',
      data: { code: s.code, name: s.name, mode, plans: this.plans, planId: s.plan_id },
    }).afterClosed().subscribe(res => {
      if (res) {
        if (typeof res === 'string') { this.snack.open(res, 'OK', { duration: 2500 }); }
        this.load();
      }
    });
  }
}
