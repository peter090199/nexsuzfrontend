import { Component, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { MatDatepicker } from '@angular/material/datepicker';
import { Subject } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { PHONE_DATEPICKER_QUERY, ResponsiveDatepickerDirective } from './responsive-datepicker.directive';

@Component({
  template: `<mat-form-field><input matInput [matDatepicker]="p"><mat-datepicker #p nxResponsiveDatepicker></mat-datepicker></mat-form-field>`
})
class HostComponent { @ViewChild('p') picker!: MatDatepicker<any>; }

describe('ResponsiveDatepickerDirective', () => {
  const screen = new Subject<BreakpointState>();
  let observed: string | string[] | undefined;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [HostComponent, ResponsiveDatepickerDirective],
      providers: [{ provide: BreakpointObserver, useValue: { observe: (q: string | string[]) => { observed = q; return screen; } } }]
    }).compileComponents();
  });

  it('phones get the touch calendar, tablets and desktops keep the popup', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const picker = fixture.componentInstance.picker;
    expect(observed).toBe(PHONE_DATEPICKER_QUERY);
    expect(picker.touchUi).toBeFalse();
    screen.next({ matches: true, breakpoints: {} });
    expect(picker.touchUi).toBeTrue();
    screen.next({ matches: false, breakpoints: {} });
    expect(picker.touchUi).toBeFalse();
  });
});
