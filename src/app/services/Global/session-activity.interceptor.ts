import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { _url } from 'src/global-variables';
import { InactivityService, idleMs } from 'src/app/services/inactivity.service';

/**
 * 30-minute inactivity rule, API side:
 *  - every signed-in API call (one that carries a bearer token) tells the server how long the user has been
 *    inactive (X-Nx-Idle, seconds), so the server can refuse calls from a tab left open with polling running;
 *  - when the API answers 401 "Unauthenticated." to a signed-in call, the session is over (idle on the server,
 *    or logged out in another tab/device): every tab drops it and goes to the sign-in page.
 * The error still reaches the caller untouched. Nothing here counts as user activity.
 */
@Injectable()
export class SessionActivityInterceptor implements HttpInterceptor {
  // looked up lazily: InactivityService uses HttpClient, which needs this interceptor
  private inactivity?: InactivityService;

  constructor(private injector: Injector) { }

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const signedIn = req.url.startsWith(_url) && req.headers.has('Authorization') && !!sessionStorage.getItem('token');
    if (!signedIn) { return next.handle(req); }

    const idle = idleMs();
    const sent = idle === null ? req : req.clone({ setHeaders: { 'X-Nx-Idle': String(Math.floor(idle / 1000)) } });

    return next.handle(sent).pipe(
      catchError((err: unknown) => {
        // Laravel's message is "Unauthenticated."; this API's handler adds "Sign in and send your access token."
        const msg = String(err instanceof HttpErrorResponse ? err.error?.message ?? '' : '');
        if (err instanceof HttpErrorResponse && err.status === 401 && msg.startsWith('Unauthenticated')) {
          this.inactivity = this.inactivity || this.injector.get(InactivityService);
          this.inactivity.expire('server');
        }
        return throwError(() => err);
      })
    );
  }
}
