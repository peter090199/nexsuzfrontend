import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { _url } from 'src/global-variables';

import { AddEditSeminarComponent } from './add-edit-seminar.component';

describe('AddEditSeminarComponent', () => {
  let component: AddEditSeminarComponent;
  let fixture: ComponentFixture<AddEditSeminarComponent>;
  let http: HttpTestingController;
  let close: jasmine.Spy;
  let onSaved: jasmine.Spy;

  async function open(data: any) {
    close = jasmine.createSpy('close');
    onSaved = jasmine.createSpy('saved');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [AddEditSeminarComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AddEditSeminarComponent);
    component = fixture.componentInstance;
    component.saved.subscribe(onSaved);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  const text = (selector: string) => fixture.nativeElement.querySelector(selector).textContent.trim();
  const submit = () => fixture.nativeElement.querySelector('button[type=submit]').click();
  const typed = { seminar_title: ' Safety ', seminar_provider: 'TESDA', date_completed: new Date(2024, 0, 5) };

  it('Add: blank form with Save; saves a new seminar, stays open and goes blank', async () => {
    await open(null);
    expect(text('h2')).toBe('Add Seminar');
    expect(text('button[type=submit]')).toBe('Save');
    submit();
    http.expectNone(_url + 'saveSeminar');
    component.seminarForm.setValue(typed);
    submit();
    const req = http.expectOne(_url + 'saveSeminar');
    expect(req.request.body).toEqual({ seminars: [{ seminar_title: 'Safety', seminar_provider: 'TESDA', date_completed: '2024-01-05' }] });
    req.flush({ success: true });
    fixture.detectChanges();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.seminarForm.value).toEqual({ seminar_title: '', seminar_provider: '', date_completed: null });
    expect(fixture.nativeElement.querySelector('mat-error')).toBeNull();
  });

  it('Edit: filled form with Update; keeps the same day, stays open with the saved values', async () => {
    await open({ id: 9, seminar_title: 'Safety', seminar_provider: 'TESDA', date_completed: '2024-01-05' });
    expect(text('h2')).toBe('Edit Seminar');
    expect(text('button[type=submit]')).toBe('Update');
    component.seminarForm.patchValue({ seminar_title: 'Safety 2' });
    submit();
    const req = http.expectOne(_url + 'updateSeminar/9');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ seminar_title: 'Safety 2', seminar_provider: 'TESDA', date_completed: '2024-01-05' });
    req.flush({ success: true });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.seminarForm.value.seminar_title).toBe('Safety 2');
  });

  it('refuses a date in the future', async () => {
    await open(null);
    const next = new Date();
    next.setDate(next.getDate() + 2);
    component.seminarForm.setValue({ ...typed, date_completed: next });
    submit();
    http.expectNone(_url + 'saveSeminar');
    fixture.detectChanges();
    expect(text('mat-error')).toContain('future');
  });

  it('keeps what was typed when the server refuses', async () => {
    await open(null);
    component.seminarForm.setValue(typed);
    submit();
    http.expectOne(_url + 'saveSeminar').flush({ message: 'No' }, { status: 422, statusText: 'x' });
    expect(component.seminarForm.value.seminar_provider).toBe('TESDA');
    expect(component.loading).toBeFalse();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
