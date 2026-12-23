import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { _url } from 'src/global-variables';

import { AddEditEducationDialogComponent } from './add-edit-education-dialog.component';

describe('AddEditEducationDialogComponent', () => {
  let component: AddEditEducationDialogComponent;
  let fixture: ComponentFixture<AddEditEducationDialogComponent>;
  let http: HttpTestingController;
  let close: jasmine.Spy;

  const saved = {
    id: 7, highest_education: 'BSIT', school_name: 'Cordova Public College', start_month: 'June', start_year: 2015,
    end_month: 'March', end_year: 2019, status: 'Graduate'
  };
  async function open(data: any) {
    close = jasmine.createSpy('close');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [AddEditEducationDialogComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AddEditEducationDialogComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  function button(text: string): HTMLButtonElement {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find(b => b.textContent!.includes(text))!;
  }

  it('saves the edited record, stays open with the saved values', async () => {
    await open(saved);
    const onSaved = jasmine.createSpy('saved');
    component.saved.subscribe(onSaved);
    component.educationForm.patchValue({ school_name: ' New School ' });
    button('Update').click();
    const req = http.expectOne(_url + 'saveEducation');
    expect(req.request.body).toEqual({ educations: [{ ...saved, school_name: 'New School', status: 'graduate' }] });
    req.flush({ success: true });
    expect(close).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(component.educationForm.value).toEqual({ ...saved, school_name: 'New School', status: 'graduate' });
  });

  it('does not send a form with a missing field, and marks it', async () => {
    await open(saved);
    component.educationForm.patchValue({ school_name: ' ' });
    component.submitForm();
    http.expectNone(_url + 'saveEducation');
    expect(component.educationForm.get('school_name')!.touched).toBeTrue();
  });

  it('opened without data it is the Add form: same fields, blank, saved as a new record', async () => {
    await open(null);
    expect(fixture.nativeElement.querySelector('h2').textContent).toBe('Add Education');
    component.submitForm();
    http.expectNone(_url + 'saveEducation');          // blank: nothing is sent
    const { id, ...fields } = { ...saved, status: 'graduate' };
    component.educationForm.patchValue(fields);
    button('Save').click();
    const req = http.expectOne(_url + 'saveEducation');
    expect(req.request.body).toEqual({ educations: [{ id: null, ...fields }] });
    req.flush({ success: true });
    fixture.detectChanges();
    expect(close).not.toHaveBeenCalled();
    expect(component.educationForm.value.school_name).toBe('');
    expect(component.educationForm.value.id).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('mat-error').length).toBe(0);   // blank, not marked as wrong
    button('Save').click();
    http.expectNone(_url + 'saveEducation');                                       // the same one is not saved twice
  });

  it('a new education needs its dates, but no end date while ongoing', async () => {
    await open(null);
    component.educationForm.patchValue({ ...saved, id: null, status: 'graduate', end_month: '', end_year: '' });
    expect(component.educationForm.valid).toBeFalse();
    component.educationForm.patchValue({ status: 'ongoing' });
    expect(component.educationForm.valid).toBeTrue();
    component.educationForm.patchValue({ start_year: '' });
    expect(component.educationForm.valid).toBeFalse();
  });

  it('only edits: there is no button to add another education', async () => {
    await open(saved);
    expect(button('Add Another Education')).toBeUndefined();
    expect(button('Save')).toBeUndefined();
  });

  it('a record imported without dates can be edited', async () => {
    await open({ ...saved, start_month: null, start_year: null, end_month: null, end_year: null });
    component.submitForm();
    expect(http.expectOne(_url + 'saveEducation').request.body.educations[0].start_year).toBeNull();
  });

  it('an ongoing education needs no end date', async () => {
    await open(saved);
    component.educationForm.patchValue({ status: 'ongoing', end_month: null, end_year: null });
    expect(component.educationForm.valid).toBeTrue();
  });

  it('refuses an end date before the start date', async () => {
    await open(saved);
    component.educationForm.patchValue({ end_year: 2014 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.date-error')).toBeTruthy();
    component.submitForm();
    http.expectNone(_url + 'saveEducation');
  });

  it('keeps the form open when the server refuses, and sends once on a double click', async () => {
    await open(saved);
    component.submitForm();
    component.submitForm();
    http.expectOne(_url + 'saveEducation').flush({ success: false, message: 'No' }, { status: 422, statusText: 'x' });
    expect(close).not.toHaveBeenCalled();
    expect(component.loading).toBeFalse();
  });
});
