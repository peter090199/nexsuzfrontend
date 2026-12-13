import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { GatewaySettings, SubscriptionApiService } from '../shared/subscription-api.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';

/**
 * Payment Gateway settings (DEF-ADMIN and DEF-MASTERADMIN; the API enforces it).
 *  - GCash QR: upload / replace / remove the QR, details, instructions, amount range, on/off
 *  - PayMongo: on/off, methods, instructions, connection test (both roles);
 *              keys and TEST/LIVE: DEF-MASTERADMIN only (the API refuses DEF-ADMIN and never returns a key)
 *  - Methods & terms: what checkout will show, and the checkout terms text
 */
@Component({
  selector: 'app-payment-gateway',
  templateUrl: './payment-gateway.component.html',
  styleUrls: ['./payment-gateway.component.scss']
})
export class PaymentGatewayComponent implements OnInit {
  s: GatewaySettings | null = null;
  loading = false;
  error = '';
  busy = '';

  gcash: any = {};
  paymongo: any = {};
  terms = '';
  cred = { credentials_environment: 'test' as 'test' | 'live', environment: 'test' as 'test' | 'live', public_key: '', secret_key: '', webhook_secret: '' };
  qrPreview: string | null = null;
  private qrFile: File | null = null;

  constructor(private api: SubscriptionApiService, private notify: NotificationsService, public shared: SharedRoutinesService) { }

  ngOnInit(): void { this.load(); }

  get isMaster(): boolean { return !!this.s?.paymongo.can_manage_credentials; }
  get role(): string { return this.shared.getRole(); }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.gatewaySettings().pipe(finalize(() => this.loading = false)).subscribe({
      next: s => this.apply(s),
      error: e => this.error = e?.status === 403 ? 'Only administrators can manage payment settings.' : SubscriptionApiService.errorMessage(e, 'Payment settings could not be loaded.')
    });
  }

  private apply(s: GatewaySettings): void {
    this.s = s;
    const g = s.gcash;
    this.gcash = { enabled: g.enabled, method_name: g.method_name, account_name: g.account_name, account_number: g.account_number,
      instructions: g.instructions, min_amount: g.min_amount, max_amount: g.max_amount, sort: g.sort };
    const p = s.paymongo;
    this.paymongo = { enabled: p.enabled, methods: [...(p.methods || [])], instructions: p.instructions, sort: p.sort };
    this.terms = s.general?.terms || '';
    this.cred.environment = p.environment;
  }

  private run(key: string, req: any, ok?: (r: any) => void): void {
    this.busy = key;
    req.pipe(finalize(() => this.busy = '')).subscribe({
      next: (r: any) => { if (r?.message) { this.notify.toastrSuccess(r.message); } ok ? ok(r) : this.load(); },
      error: (e: any) => this.notify.toastrError(SubscriptionApiService.errorMessage(e))
    });
  }

  // ---------------- GCash QR
  onQr(ev: Event): void {
    const f = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!f) { return; }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { this.notify.toastrError('Use a PNG, JPG or WEBP image.'); return; }
    if (f.size > 2 * 1024 * 1024) { this.notify.toastrError('The QR image must be 2 MB or smaller.'); return; }
    this.qrFile = f;
    const reader = new FileReader();
    reader.onload = () => this.qrPreview = reader.result as string;
    reader.readAsDataURL(f);
  }
  cancelQr(): void { this.qrFile = null; this.qrPreview = null; }
  uploadQr(): void {
    if (!this.qrFile) { return; }
    this.run('qr', this.api.uploadQr(this.qrFile), () => { this.cancelQr(); this.load(); });
  }
  removeQr(): void {
    if (!confirm('Remove the GCash QR image? GCash QR will be turned off at checkout.')) { return; }
    this.run('qr', this.api.removeQr());
  }
  saveGcash(): void {
    const v = { ...this.gcash, max_amount: this.gcash.max_amount === '' ? null : this.gcash.max_amount };
    this.run('gcash', this.api.saveGcash(v));
  }

  // ---------------- PayMongo
  toggleMethod(m: string, on: boolean): void {
    const set = new Set<string>(this.paymongo.methods);
    on ? set.add(m) : set.delete(m);
    this.paymongo.methods = (this.s?.paymongo.available_methods || []).map(x => x.value).filter(v => set.has(v));
  }
  savePaymongo(): void { this.run('paymongo', this.api.savePaymongo(this.paymongo)); }
  testPaymongo(): void { this.run('test', this.api.testPaymongo(), () => this.load()); }
  saveCredentials(): void {
    if (this.cred.environment === 'live' && this.s?.paymongo.environment !== 'live'
      && !confirm('Switch PayMongo to LIVE? Real customer payments will be taken.')) { return; }
    const v: any = { credentials_environment: this.cred.credentials_environment, environment: this.cred.environment };
    for (const k of ['public_key', 'secret_key', 'webhook_secret']) { const val = (this.cred as any)[k].trim(); if (val) { v[k] = val; } }
    this.run('cred', this.api.savePaymongoCredentials(v), () => { this.cred.public_key = this.cred.secret_key = this.cred.webhook_secret = ''; this.load(); });
  }
  clearKey(field: string): void {
    if (!confirm(`Delete the ${this.cred.credentials_environment.toUpperCase()} ${field.replace('_', ' ')}?`)) { return; }
    this.run('cred', this.api.savePaymongoCredentials({ credentials_environment: this.cred.credentials_environment, clear: [field] }));
  }
  copy(text: string): void { navigator.clipboard?.writeText(text).then(() => this.notify.toastrSuccess('Copied.')); }

  // ---------------- terms
  saveTerms(): void { this.run('terms', this.api.saveGeneral({ terms: this.terms })); }
}
