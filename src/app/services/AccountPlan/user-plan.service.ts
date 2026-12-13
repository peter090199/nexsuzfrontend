import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { _url } from 'src/global-variables';

@Injectable({
  providedIn: 'root'
})
export class UserPlanService {

  constructor(private http: HttpClient) { }

  private getAuthToken(): string {
    return sessionStorage.getItem('token') || '';
  }

  private createHeaders(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${this.getAuthToken()}`,
      'Content-Type': 'application/json'
    });
  }

  /**
   * CREATE
   */
  save(data: any): Observable<any> {
    return this.http.post(
      `${_url}account-plan/save`,
      data,
      { headers: this.createHeaders() }
    );
  }

  /**
   * READ ALL
   */
  getAll(includeInactive = false, audience?: string): Observable<any> {
    const q = [includeInactive ? 'all=1' : '', audience ? `audience=${encodeURIComponent(audience)}` : ''].filter(Boolean).join('&');
    return this.http.get(
      `${_url}account-plan/list${q ? '?' + q : ''}`,
      { headers: this.createHeaders() }
    );
  }

  /** Plans with their features and limits for the signed-in account's own audience (job seeker or recruiter plans). */
  overview(): Observable<any> {
    return this.http.get(`${_url}plans/overview`, { headers: this.createHeaders() });
  }

  /** Currently authenticated account (used for the checkout account summary) */
  getCurrentUser(): Observable<any> {
    return this.http.get(`${_url}user`, { headers: this.createHeaders() });
  }

  /** Public plan list; `audience` = DEF-USERS (job seekers) or DEF-CLIENT (recruiters), omitted = every plan. */
  getPlan(audience?: string): Observable<any> {
    return this.http.get(`${_url}getPlanpublic${audience ? '?audience=' + encodeURIComponent(audience) : ''}`);
  }


  /**
   * READ SINGLE
   */
  getById(planId: string): Observable<any> {
    return this.http.get(
      `${_url}account-plan/show/${planId}`,
      { headers: this.createHeaders() }
    );
  }

  /**
   * UPDATE
   */
  update(planId: string, data: any): Observable<any> {
    return this.http.put(
      `${_url}account-plan/update/${planId}`,
      data,
      { headers: this.createHeaders() }
    );
  }

  /**
   * DELETE
   */
  delete(id: number): Observable<any> {
    return this.http.delete(
      `${_url}account-plan/delete/${id}`,
      { headers: this.createHeaders() }
    );
  }

  /**
   * DEACTIVATE
   */
  deactivate(id: number | string): Observable<any> {
    return this.http.patch(
      `${_url}account-plan/deactivate/${id}`,
      {},
      { headers: this.createHeaders() }
    );
  }



  /** ENABLE (DEF-MASTERADMIN) */
  activate(planId: string): Observable<any> {
    return this.http.patch(`${_url}account-plan/activate/${planId}`, {}, { headers: this.createHeaders() });
  }

  /** MOST POPULAR badge (DEF-MASTERADMIN) */
  setPopular(planId: string): Observable<any> {
    return this.http.patch(`${_url}account-plan/popular/${planId}`, {}, { headers: this.createHeaders() });
  }

  /** A user's active subscription (DEF-MASTERADMIN) */
  getUserSubscription(code: string | number): Observable<any> {
    return this.http.get(`${_url}account-plan/user-subscription/${code}`, { headers: this.createHeaders() });
  }

  /** Admin plan change for a user (DEF-MASTERADMIN). Not a payment. */
  assignPlan(data: { code: string | number; planId: string; remarks?: string }): Observable<any> {
    return this.http.post(`${_url}account-plan/assign`, data, { headers: this.createHeaders() });
  }

  // Feature APIs
  saveFeature(data: any) {
    return this.http.post(
      `${_url}account-plan-details/save`,
      data,
      { headers: this.createHeaders() }
    );
  }

  getFeatures(planId: string) {
    return this.http.get(
      `${_url}account-plan-details/getByPlan/${planId}`,
      { headers: this.createHeaders() }
    );
  }

  getFeatures2(planId: string) {
    return this.http.get(
      `${_url}getByPlanpublic/${planId}`,
    );
  }


  updateFeature(id: number, data: any) {
    return this.http.put(
      `${_url}account-plan-details/update/${id}`,
      data,
      { headers: this.createHeaders() }
    );
  }

  deleteFeature(id: number) {
    return this.http.delete(
      `${_url}account-plan-details/delete/${id}`,
      { headers: this.createHeaders() }
    );
  }

  /** The signed-in account's own payments (paid plans wait for an administrator's verification). */
  myPayments(): Observable<any> {
    return this.http.get(`${_url}account-plan/my-payments`, { headers: this.createHeaders() });
  }

  /** The signed-in account's own subscription history. */
  myHistory(): Observable<any> {
    return this.http.get(`${_url}account-plan/my-history`, { headers: this.createHeaders() });
  }

  /** Withdraw one's own pending payment. */
  cancelPayment(id: number): Observable<any> {
    return this.http.post(`${_url}account-plan/my-payments/${id}/cancel`, {}, { headers: this.createHeaders() });
  }

  /** Everything the checkout shows, computed by the server: plan, features, price, enabled payment methods, terms. */
  checkoutDetails(planId: string): Observable<any> {
    return this.http.get(`${_url}account-plan/checkout/${encodeURIComponent(planId)}`, { headers: this.createHeaders() });
  }

  /** One of my payments; a PayMongo payment is re-checked with PayMongo by the server first. */
  paymentStatus(id: number): Observable<any> {
    return this.http.get(`${_url}account-plan/my-payments/${id}`, { headers: this.createHeaders() });
  }

  /** GCash QR payment: reference + proof image (multipart, so no JSON content type). */
  submitManualPayment(form: FormData): Observable<any> {
    return this.http.post(`${_url}account-plan/upgrade`, form, {
      headers: new HttpHeaders({ Authorization: `Bearer ${this.getAuthToken()}`, Accept: 'application/json' })
    });
  }

  /** My uploaded payment proof, as a file (the API serves it only to me and to administrators). */
  myPaymentProof(id: number): Observable<Blob> {
    return this.http.get(`${_url}account-plan/my-payments/${id}/proof`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${this.getAuthToken()}` }), responseType: 'blob'
    });
  }

  //upgradeplan
  upgradePlan(data: any) {
    return this.http.post(
      `${_url}account-plan/upgrade`,
      data,
      {
        headers: this.createHeaders()
      }
    );
  }

  activateFreePlan() {
    return this.http.post(
      `${_url}account-plan/free-plan`,
      {},
      {
        headers: this.createHeaders()
      }
    );
  }

}