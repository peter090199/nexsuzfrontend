import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { PaymentGatewayComponent } from './payment-gateway.component';
import { SubscriptionApiService } from '../shared/subscription-api.service';

describe('PaymentGatewayComponent', () => {
  let fixture: ComponentFixture<PaymentGatewayComponent>;
  let component: PaymentGatewayComponent;
  let api: jasmine.SpyObj<SubscriptionApiService>;

  const settings = (master: boolean) => ({
    role: master ? 'DEF-MASTERADMIN' : 'DEF-ADMIN',
    gcash: { enabled: false, method_name: 'GCash QR', account_name: '', account_number: '', instructions: '', min_amount: 1, max_amount: null, sort: 1,
      qr_path: null, qr_url: null, configured: false, updated_by: null, updated_at: null },
    paymongo: { enabled: false, environment: 'test', methods: ['gcash'], instructions: '', sort: 2, updated_by: null, updated_at: null, last_test: null,
      available_methods: [{ value: 'gcash', label: 'GCash' }, { value: 'qrph', label: 'QR Ph' }, { value: 'card', label: 'Credit / Debit Card' }],
      secret_key_set: master, webhook_secret_set: false, webhook_url: 'https://x/api/paymongo/webhook', can_manage_credentials: master,
      ...(master ? { credentials: { test: { public_key: null, secret_key: '••••••••3456', webhook_secret: null }, live: { public_key: null, secret_key: null, webhook_secret: null } } } : {}) },
    general: { terms: '' },
  });

  async function make(master: boolean): Promise<void> {
    api = jasmine.createSpyObj('SubscriptionApiService', ['gatewaySettings', 'saveGcash', 'uploadQr', 'removeQr', 'savePaymongo', 'savePaymongoCredentials', 'testPaymongo', 'saveGeneral']);
    api.gatewaySettings.and.returnValue(of(settings(master) as any));
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [PaymentGatewayComponent],
      providers: [{ provide: SubscriptionApiService, useValue: api }],
    }).compileComponents();
    fixture = TestBed.createComponent(PaymentGatewayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('DEF-ADMIN: no key fields, keys managed by the master administrator', async () => {
    await make(false);
    expect(component.isMaster).toBeFalse();
    expect(component.s?.paymongo.credentials).toBeUndefined();
  });

  it('DEF-MASTERADMIN: only masked keys are held, and blank key fields are not sent', async () => {
    await make(true);
    expect(component.isMaster).toBeTrue();
    expect(JSON.stringify(component.s)).not.toContain('sk_test_');
    api.savePaymongoCredentials.and.returnValue(of({ success: true }));
    component.cred.secret_key = '';
    component.cred.public_key = ' pk_test_abc12345678 ';
    component.saveCredentials();
    const sent = api.savePaymongoCredentials.calls.mostRecent().args[0];
    expect(sent.public_key).toBe('pk_test_abc12345678');
    expect('secret_key' in sent).toBeFalse();
  });

  it('keeps PayMongo methods in the documented order', async () => {
    await make(true);
    component.toggleMethod('card', true);
    component.toggleMethod('qrph', true);
    expect(component.paymongo.methods).toEqual(['gcash', 'qrph', 'card']);
  });

  it('refuses a non-image QR before uploading', async () => {
    await make(false);
    component.onQr({ target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })], value: '' } } as any);
    expect(component.qrPreview).toBeNull();
    expect(api.uploadQr).not.toHaveBeenCalled();
  });
});
