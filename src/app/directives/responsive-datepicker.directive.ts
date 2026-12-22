import { Directive, Host, OnDestroy, OnInit } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDatepicker } from '@angular/material/datepicker';
import { Subscription } from 'rxjs';

/**
 * Phones (narrow, or short in landscape): the calendar opens as Material's touch calendar, centred on the screen
 * with large day cells, instead of the 296x354 popup pinned to the field, which can be squeezed or cut off near the
 * bottom of a dialog or a small viewport. Tablets and desktops keep the normal popup.
 *
 *   <mat-datepicker #picker nxResponsiveDatepicker></mat-datepicker>
 */
export const PHONE_DATEPICKER_QUERY = '(max-width: 599.98px), (max-height: 499.98px)';

@Directive({ selector: 'mat-datepicker[nxResponsiveDatepicker]' })
export class ResponsiveDatepickerDirective implements OnInit, OnDestroy {
  private sub?: Subscription;

  constructor(@Host() private picker: MatDatepicker<any>, private breakpoints: BreakpointObserver) { }

  ngOnInit(): void {
    this.sub = this.breakpoints.observe(PHONE_DATEPICKER_QUERY).subscribe(state => {
      if (this.picker.touchUi === state.matches) { return; }
      if (this.picker.opened) { this.picker.close(); }   // switching mode while open would leave the old popup behind
      this.picker.touchUi = state.matches;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
