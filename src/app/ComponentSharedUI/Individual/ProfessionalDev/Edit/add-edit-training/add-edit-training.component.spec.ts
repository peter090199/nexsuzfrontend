import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { _url } from 'src/global-variables';

import { AddEditTrainingComponent } from './add-edit-training.component';

describe('AddEditTrainingComponent', () => {
  let component: AddEditTrainingComponent;
  let fixture: ComponentFixture<AddEditTrainingComponent>;
  let http: HttpTestingController;
  let close: jasmine.Spy;
  let onSaved: jasmine.Spy;

  async function open(data: any) {
    close = jasmine.createSpy('close');
    onSaved = jasmine.createSpy('saved');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [AddEditTrainingComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AddEditTrainingComponent);
    component = fixture.componentInstance;
    component.saved.subscribe(onSaved);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  const text = (selector: string) => fixture.nativeElement.querySelector(selector).textContent.trim();
  const submit = () => fixture.nativeElement.querySelector('button[type=submit]').click();
  const typed = { training_title: ' Safety ', training_provider: 'TESDA', date_completed: new Date(2024, 0, 5) };

  it('Add: blank form with Save; saves a new training, stays open and goes blank', async () => {
    await open(null);
    expect(text('h2')).toBe('Add Training');
    expect(text('button[type=submit]')).toBe('Save');
    submit();
    http.expectNone(_url + 'saveTrainings');
    component.trainingForm.setValue(typed);
    submit();
    const req = http.expectOne(_url + 'saveTrainings');
    expect(req.request.body).toEqual([{ training_title: 'Safety', training_provider: 'TESDA', date_completed: '2024-01-05' }]);
    req.flush({ success: true });
    fixture.detectChanges();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.trainingForm.value).toEqual({ training_title: '', training_provider: '', date_completed: null });
    expect(fixture.nativeElement.querySelector('mat-error')).toBeNull();
  });

  it('Edit: filled form with Update; keeps the same day, stays open with the saved values', async () => {
    await open({ id: 9, training_title: 'Safety', training_provider: 'TESDA', date_completed: '2024-01-05' });
    expect(text('h2')).toBe('Edit Training');
    expect(text('button[type=submit]')).toBe('Update');
    component.trainingForm.patchValue({ training_title: 'Safety 2' });
    submit();
    const req = http.expectOne(_url + 'updateTrainings/9');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ training_title: 'Safety 2', training_provider: 'TESDA', date_completed: '2024-01-05' });
    req.flush({ success: true });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.trainingForm.value.training_title).toBe('Safety 2');
  });

  it('says so when the training is already on the list', async () => {
    await open(null);
    const warn = spyOn(TestBed.inject(NotificationsService), 'toastrWarning');
    component.trainingForm.setValue(typed);
    submit();
    http.expectOne(_url + 'saveTrainings').flush({ success: true, inserted: 0 });
    expect(warn).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(component.trainingForm.value.training_provider).toBe('TESDA');
  });

  it('refuses a date in the future', async () => {
    await open(null);
    const next = new Date();
    next.setDate(next.getDate() + 2);
    component.trainingForm.setValue({ ...typed, date_completed: next });
    submit();
    http.expectNone(_url + 'saveTrainings');
    fixture.detectChanges();
    expect(text('mat-error')).toContain('future');
  });

  it('keeps what was typed when the server refuses', async () => {
    await open(null);
    component.trainingForm.setValue(typed);
    submit();
    http.expectOne(_url + 'saveTrainings').flush({ message: 'No' }, { status: 422, statusText: 'x' });
    expect(component.trainingForm.value.training_provider).toBe('TESDA');
    expect(component.loading).toBeFalse();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
