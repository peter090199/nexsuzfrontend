import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { _url } from 'src/global-variables';

import { AddEditWorkExprienceComponent } from './add-edit-work-exprience.component';

describe('AddEditWorkExprienceComponent', () => {
  let component: AddEditWorkExprienceComponent;
  let fixture: ComponentFixture<AddEditWorkExprienceComponent>;
  let http: HttpTestingController;
  let close: jasmine.Spy;
  let onSaved: jasmine.Spy;

  async function open(data: any) {
    close = jasmine.createSpy('close');
    onSaved = jasmine.createSpy('saved');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [AddEditWorkExprienceComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AddEditWorkExprienceComponent);
    component = fixture.componentInstance;
    component.saved.subscribe(onSaved);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  const text = (selector: string) => fixture.nativeElement.querySelector(selector).textContent.trim();
  const submit = () => fixture.nativeElement.querySelector('button[type=submit]').click();
  const typed = { company_name: ' Safety ', position: 'TESDA', job_description: 'Welds', date_completed: new Date(2024, 0, 5) };

  it('Add: blank form with Save; saves a new work experience, stays open and goes blank', async () => {
    await open(null);
    expect(text('h2')).toBe('Add Work Experience');
    expect(text('button[type=submit]')).toBe('Save');
    submit();
    http.expectNone(_url + 'saveEmployment');
    component.workForm.setValue(typed);
    submit();
    const req = http.expectOne(_url + 'saveEmployment');
    expect(req.request.body).toEqual([{ company_name: 'Safety', position: 'TESDA', job_description: 'Welds', date_completed: '2024-01-05' }]);
    req.flush({ success: true });
    fixture.detectChanges();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.workForm.value).toEqual({ company_name: '', position: '', job_description: '', date_completed: null });
    expect(fixture.nativeElement.querySelector('mat-error')).toBeNull();
  });

  it('Edit: filled form with Update; keeps the same day, stays open with the saved values', async () => {
    await open({ id: 9, company_name: 'Safety', position: 'TESDA', job_description: 'Welds', date_completed: '2024-01-05' });
    expect(text('h2')).toBe('Edit Work Experience');
    expect(text('button[type=submit]')).toBe('Update');
    component.workForm.patchValue({ company_name: 'Safety 2' });
    submit();
    const req = http.expectOne(_url + 'updateWorkExperience/9');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ company_name: 'Safety 2', position: 'TESDA', job_description: 'Welds', date_completed: '2024-01-05' });
    req.flush({ success: true });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.workForm.value.company_name).toBe('Safety 2');
  });

  it('says so when the work experience is already on the list', async () => {
    await open(null);
    const warn = spyOn(TestBed.inject(NotificationsService), 'toastrWarning');
    component.workForm.setValue(typed);
    submit();
    http.expectOne(_url + 'saveEmployment').flush({ success: true, inserted: 0 });
    expect(warn).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(component.workForm.value.position).toBe('TESDA');
  });

  it('refuses a date in the future', async () => {
    await open(null);
    const next = new Date();
    next.setDate(next.getDate() + 2);
    component.workForm.setValue({ ...typed, date_completed: next });
    submit();
    http.expectNone(_url + 'saveEmployment');
    fixture.detectChanges();
    expect(text('mat-error')).toContain('future');
  });

  it('keeps what was typed when the server refuses', async () => {
    await open(null);
    component.workForm.setValue(typed);
    submit();
    http.expectOne(_url + 'saveEmployment').flush({ message: 'No' }, { status: 422, statusText: 'x' });
    expect(component.workForm.value.position).toBe('TESDA');
    expect(component.loading).toBeFalse();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
