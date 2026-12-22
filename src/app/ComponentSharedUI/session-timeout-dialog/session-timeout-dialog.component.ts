import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface SessionTimeoutDialogData {
  /** checks the session with the server and restarts the inactivity clock; resolves false when it could not */
  stay: () => Promise<boolean>;
  /** the normal logout, right away */
  logout: () => void;
}

/** Shown by InactivityService after 25 minutes without activity. It never extends the session by itself. */
@Component({
  selector: 'app-session-timeout-dialog',
  template: `
    <h2 mat-dialog-title>Your Session Is About to Expire</h2>
    <mat-dialog-content>
      <p>You have been inactive for 25 minutes. Your session will automatically expire in 5 minutes for security purposes.</p>
      <p *ngIf="failed" class="session-timeout-error" role="alert">We couldn't confirm your session. Check your connection and try again.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [disabled]="checking" (click)="logout()">Log Out</button>
      <button mat-raised-button color="primary" type="button" cdkFocusInitial [disabled]="checking" (click)="stay()">
        {{ checking ? 'Checking…' : 'Stay Logged In' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`.session-timeout-error { color: #c62828; font-size: 13px; margin: 8px 0 0; }`]
})
export class SessionTimeoutDialogComponent {
  checking = false;
  failed = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) private data: SessionTimeoutDialogData
  ) { }

  async stay(): Promise<void> {
    this.checking = true;
    this.failed = false;
    const ok = await this.data.stay();   // closes this dialog when the server confirms the session
    this.checking = false;
    this.failed = !ok;
  }

  logout(): void {
    this.data.logout();   // also closes this dialog
  }
}
