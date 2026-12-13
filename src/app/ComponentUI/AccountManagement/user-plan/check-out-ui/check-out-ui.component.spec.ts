import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { CheckOutUIComponent } from './check-out-ui.component';
import { UserPlanService } from 'src/app/services/AccountPlan/user-plan.service';

/** Checkout reads everything from GET account-plan/checkout/{planId}: nothing about price or methods is hard-coded. */
describe('CheckOutUIComponent', () => {
  let component: CheckOutUIComponent;
  let fixture: ComponentFixture<CheckOutUIComponent>;
  let api: jasmine.SpyObj<UserPlanService>;
  let query: any = {};

  const details = (over: any = {}) => ({ success: true, data: {
    plan: { planId: 'PLN1', plan_name: 'Pro', audience: 'DEF-USERS', audience_label: 'Job seeker', billing: 'monthly', features: [] },
    pricing: { currency: 'PHP', price: 299, discount: 0, tax: 0, total: 299 },
    can_purchase: true, blocked_reason: null, terms: '', open_payment: null,
    methods: [
      { value: 'gcash_qr', gateway: 'manual', label: 'GCash QR', manual: true, gcash: { qr_url: 'http://x/qr.png', account_name: 'NEXSUZ', account_number: '•••4567', instructions: 'Scan' } },
      { value: 'paymongo_gcash', gateway: 'paymongo', label: 'GCash (PayMongo)', manual: false, test_mode: true },
    ], ...over } });

  async function make(res: any = details()): Promise<void> {
    api = jasmine.createSpyObj('UserPlanService', ['checkoutDetails', 'getCurrentUser', 'submitManualPayment', 'upgradePlan', 'activateFreePlan', 'paymentStatus']);
    api.getCurrentUser.and.returnValue(of({ fullname: 'Test', email: 't@x' }));
    api.checkoutDetails.and.returnValue(res instanceof Error ? throwError(() => ({ status: 403, error: { message: res.message } })) : of(res));
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [CheckOutUIComponent],
      providers: [
        { provide: UserPlanService, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ planId: 'PLN1' })), snapshot: { queryParamMap: convertToParamMap(query) } } },
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(CheckOutUIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => { query = {}; });

  it('shows the server total (no VAT added in the browser) and only the methods the server offers', async () => {
    await make();
    expect(api.checkoutDetails).toHaveBeenCalledWith('PLN1');
    expect(component.total).toBe(299);
    expect(component.methods.map(m => m.value)).toEqual(['gcash_qr', 'paymongo_gcash']);
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('PayPal');
    expect(text).not.toContain('VAT');
  });

  it('GCash QR needs a reference and a proof image before anything is sent', async () => {
    await make();
    component.selectPayment('gcash_qr');
    component.agreed = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img.gcash-qr')?.getAttribute('src')).toBe('http://x/qr.png');
    component.subscribe();
    expect(api.submitManualPayment).not.toHaveBeenCalled();
    expect(component.referenceInvalid).toBeTrue();
    expect(component.proofInvalid).toBeTrue();

    component.referenceNo = 'GC1234567';
    component.proofFile = new File(['x'], 'p.png', { type: 'image/png' });
    api.submitManualPayment.and.returnValue(of({ success: true, pending: true, data: { payment_no: 'PAY1' } }));
    component.subscribe();
    const form = api.submitManualPayment.calls.mostRecent().args[0] as FormData;
    expect(form.get('payment_method')).toBe('gcash_qr');
    expect(form.get('amount')).toBeNull();                 // the amount is never sent: the server uses the plan price
    expect(component.isPending).toBeTrue();
  });

  it('rejects a non-image proof file', async () => {
    await make();
    component.onProof({ target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } } as any);
    expect(component.proofFile).toBeNull();
    expect(component.proofError).toContain('PNG');
  });

  it('PayMongo: only follows an https redirect returned by the API', async () => {
    await make();
    component.selectPayment('paymongo_gcash');
    component.agreed = true;
    api.upgradePlan.and.returnValue(of({ success: true, pending: true, redirect: 'javascript:alert(1)' }));
    component.subscribe();
    expect(api.upgradePlan).toHaveBeenCalledWith({ planId: 'PLN1', payment_method: 'paymongo_gcash' });
    expect(component.errorMessage).toContain('could not be opened');
  });

  it('with no configured method it says so and offers no option', async () => {
    await make(details({ methods: [] }));
    expect(fixture.nativeElement.textContent).toContain('Online payment is not available');
    expect(fixture.nativeElement.querySelectorAll('.pay-option').length).toBe(0);
  });

  it('shows the reason when the plan is for another account type', async () => {
    await make(new Error('This plan is not for your account type.'));
    expect(component.planNotFound).toBeTrue();
    expect(component.planUnavailableReason).toContain('not for your account type');
  });

  it('back from PayMongo: trusts the server status, not the URL', async () => {
    query = { payment: '7', result: 'success' };
    api = undefined as any;
    await (async () => {
      const spy = jasmine.createSpyObj('UserPlanService', ['checkoutDetails', 'getCurrentUser', 'paymentStatus']);
      spy.getCurrentUser.and.returnValue(of({}));
      spy.checkoutDetails.and.returnValue(of(details()));
      spy.paymentStatus.and.returnValue(of({ success: true, data: { id: 7, status: 'expired', payment_no: 'PAY7' } }));
      await TestBed.configureTestingModule({
        imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [CheckOutUIComponent],
        providers: [
          { provide: UserPlanService, useValue: spy },
          { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ planId: 'PLN1' })), snapshot: { queryParamMap: convertToParamMap(query) } } },
        ]
      }).compileComponents();
      fixture = TestBed.createComponent(CheckOutUIComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      expect(spy.paymentStatus).toHaveBeenCalledWith(7);
    })();
    expect(component.returnPayment.status).toBe('expired');
    expect(fixture.nativeElement.textContent).not.toContain('Payment confirmed');
  });
});
