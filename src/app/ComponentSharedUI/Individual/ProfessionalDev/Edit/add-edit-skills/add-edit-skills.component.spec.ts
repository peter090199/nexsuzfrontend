import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { _url } from 'src/global-variables';

import { AddEditSkillsComponent } from './add-edit-skills.component';

describe('AddEditSkillsComponent', () => {
  let component: AddEditSkillsComponent;
  let fixture: ComponentFixture<AddEditSkillsComponent>;
  let http: HttpTestingController;
  let close: jasmine.Spy;
  let onSaved: jasmine.Spy;

  async function open(data: any) {
    close = jasmine.createSpy('close');
    onSaved = jasmine.createSpy('saved');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      declarations: [AddEditSkillsComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AddEditSkillsComponent);
    component = fixture.componentInstance;
    component.saved.subscribe(onSaved);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }
  const text = (selector: string) => fixture.nativeElement.querySelector(selector).textContent.trim();
  const submit = () => fixture.nativeElement.querySelector('button[type=submit]').click();

  it('Add: blank form with Save; saves a new skill, stays open and goes blank', async () => {
    await open(null);
    expect(text('h2')).toBe('Add Skill');
    expect(text('mat-label')).toBe('Type or select a skill');
    expect(text('button[type=submit]')).toBe('Save');
    submit();
    http.expectNone(_url + 'saveSkills');
    component.skillForm.setValue({ skills: ' Welding ' });
    submit();
    const req = http.expectOne(_url + 'saveSkills');
    expect(req.request.body).toEqual([{ skills: 'Welding' }]);
    req.flush({ success: true, inserted: [{ id: 1 }] });
    fixture.detectChanges();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.skillForm.value.skills).toBe('');
    expect(fixture.nativeElement.querySelector('mat-error')).toBeNull();
  });

  it('Edit: filled form with Update; updates that skill without touching the list row, stays open', async () => {
    const row = { id: 5, skills: 'Welding' };
    await open(row);
    expect(text('h2')).toBe('Edit Skill');
    expect(text('button[type=submit]')).toBe('Update');
    component.skillForm.setValue({ skills: 'Pipe Welding' });
    expect(row.skills).toBe('Welding');
    submit();
    const req = http.expectOne(_url + 'skills/5');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ skills: 'Pipe Welding' });
    req.flush({ success: true });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(component.skillForm.value.skills).toBe('Pipe Welding');
  });

  it('says so when the skill is already on the list', async () => {
    await open(null);
    const warn = spyOn(TestBed.inject(NotificationsService), 'toastrWarning');
    component.skillForm.setValue({ skills: 'Welding' });
    submit();
    http.expectOne(_url + 'saveSkills').flush({ success: true, message: '0 skill(s) saved successfully.', inserted: [] });
    expect(warn).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('filters the suggestions while typing', async () => {
    await open(null);
    let shown: string[] = [];
    component.filteredSkills.subscribe(list => shown = list);
    expect(shown.length).toBe(24);
    component.skillForm.setValue({ skills: 'front' });
    expect(shown).toEqual(['Front End Developer']);
  });

  it('keeps what was typed when the server refuses', async () => {
    await open(null);
    component.skillForm.setValue({ skills: 'Welding' });
    submit();
    http.expectOne(_url + 'saveSkills').flush({ message: 'No' }, { status: 500, statusText: 'x' });
    expect(component.skillForm.value.skills).toBe('Welding');
    expect(component.loading).toBeFalse();
  });
});
