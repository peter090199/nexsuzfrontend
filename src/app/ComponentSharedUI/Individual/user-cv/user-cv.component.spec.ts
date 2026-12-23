import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { CvSetupService, CvStatus } from 'src/app/services/CV/cv-setup.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';

import { AddEditEducationDialogComponent } from '../ProfessionalDev/Edit/add-edit-education-dialog/add-edit-education-dialog.component';
import { AddEditSkillsComponent } from '../ProfessionalDev/Edit/add-edit-skills/add-edit-skills.component';
import { AddEditSeminarComponent } from '../ProfessionalDev/Edit/add-edit-seminar/add-edit-seminar.component';
import { AddEditTrainingComponent } from '../ProfessionalDev/Edit/add-edit-training/add-edit-training.component';
import { AddEditCertificateComponent } from '../ProfessionalDev/Edit/add-edit-certificate/add-edit-certificate.component';
import { AddEditWorkExprienceComponent } from '../ProfessionalDev/Edit/add-edit-work-exprience/add-edit-work-exprience.component';
import { UserCVComponent } from './user-cv.component';

describe('UserCVComponent', () => {
  let component: UserCVComponent;
  let fixture: ComponentFixture<UserCVComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ UserCVComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserCVComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('Add Education and Edit Education open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadEducationData');
    const record = { id: 7 };
    component.AddEducation();
    component.editEducation(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditEducationDialogComponent);
    expect(edit[0]).toBe(AddEditEducationDialogComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);      // the list refreshes on each save
  });

  it('Add Skills and the skill edit icon open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadSkills');
    const record = { id: 7 };
    component.AddSkills();
    component.editSkills(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditSkillsComponent);
    expect(edit[0]).toBe(AddEditSkillsComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('Add Seminar and the seminar edit icon open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadSeminarData');
    const record = { id: 7 };
    component.AddSeminar();
    component.editSeminar(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditSeminarComponent);
    expect(edit[0]).toBe(AddEditSeminarComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('Add Training and the training edit icon open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadTrainingData');
    const record = { id: 7 };
    component.AddTrainings();
    component.editTraining(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditTrainingComponent);
    expect(edit[0]).toBe(AddEditTrainingComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('Add Certificate and the certificate edit icon open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadCertificateData');
    const record = { id: 7 };
    component.AddCertificate();
    component.editCertificate(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditCertificateComponent);
    expect(edit[0]).toBe(AddEditCertificateComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('Add Work Experience and the work experience edit icon open the same form', () => {
    const open = spyOn((component as any).dialog as MatDialog, 'open').and.returnValue({ componentInstance: { saved: of(undefined) } } as any);
    const reload = spyOn(component, 'loadWorkExperienceData');
    const record = { id: 7 };
    component.AddEmployment();
    component.editWorkexperience(record);
    const [add, edit] = open.calls.allArgs();
    expect(add[0]).toBe(AddEditWorkExprienceComponent);
    expect(edit[0]).toBe(AddEditWorkExprienceComponent);
    expect(add[1]!.data).toBeNull();
    expect(edit[1]!.data).toBe(record);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  describe('header and steps', () => {
    const el = () => fixture.nativeElement as HTMLElement;

    it('has a hero header with the step title instead of the old flat toolbar', () => {
      expect(el().querySelector('mat-toolbar')).toBeNull();
      expect(el().querySelector('header.cv-hero')).toBeTruthy();
      expect(el().querySelectorAll('h1').length).toBe(1);
      expect(el().querySelector('h1.cv-title')!.textContent).toContain('Build Your Basic Information');
      expect(el().querySelector('.cv-eyebrow')!.textContent).toContain('Step 1 of 4');
    });

    it('keeps the View CV button working', () => {
      const btn = el().querySelector('button.toolbar-btn') as HTMLButtonElement;
      expect(btn.getAttribute('aria-label')).toContain('Preview, print or download my CV');
      const spy = spyOn(component, 'previewAndFinish');
      btn.click();
      expect(spy).toHaveBeenCalled();
    });

    it('the progress bar and counter follow the open step', () => {
      const bar = () => el().querySelector('.cv-progress') as HTMLElement;
      expect(bar().getAttribute('aria-valuenow')).toBe('25');
      component.onStepChange({ selectedIndex: 2 } as any);
      fixture.detectChanges();
      expect(component.progressPct).toBe(75);
      expect(bar().getAttribute('aria-valuenow')).toBe('75');
      expect((bar().firstElementChild as HTMLElement).style.width).toBe('75%');
      expect(el().querySelector('.cv-eyebrow')!.textContent).toContain('Step 3 of 4');
      expect(el().querySelector('h1.cv-title')!.textContent).toContain('Build Your Summary');
      component.onStepChange({ selectedIndex: 3 } as any);
      expect(component.progressPct).toBe(100);
    });

    it('the step headers use short names that fit, not the long page headings', () => {
      expect(component.stepShort).toEqual(['Basic info', 'Location', 'Summary', 'Qualifications']);
      const labels = Array.from(el().querySelectorAll('.mat-step-label')).map(l => l.textContent!.trim());
      expect(labels).toEqual(component.stepShort);
    });

    it('no longer repeats a second progress bar in the footer', () => {
      expect(el().querySelector('.progress-bar-container')).toBeNull();
      expect(el().querySelector('footer.mat-footer')).toBeTruthy();
    });
  });

  describe('set up your CV first', () => {
    const incomplete: CvStatus = { applies: true, complete: false, missing: ['Summary', 'Date of birth'], total: 9 };
    const banner = () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid="cv-setup-banner"]');

    it('shows the banner with what is still missing while the CV is unfinished', () => {
      // the page shows nothing until it knows the CV mode; here: the builder
      component.cvModeLoaded = true;
      component.setup = incomplete;
      fixture.detectChanges();
      const el = banner()!;
      expect(el).toBeTruthy();
      expect(el.textContent).toContain('Set up your CV first');
      expect(el.textContent).toContain('this is the only page you can open');
      const chips = Array.from(el.querySelectorAll('.chip')).map(c => c.textContent!.trim());
      expect(chips).toEqual(['Summary', 'Date of birth']);
    });

    it('does not flash the banner before the CV mode is known, nor show it in upload-only mode', () => {
      component.setup = incomplete;
      fixture.detectChanges();
      expect(banner()).toBeNull();
      component.cvModeLoaded = true;
      component.cvUploadOnly = true;
      fixture.detectChanges();
      expect(banner()).toBeNull();
    });

    it('hides the banner once the CV is finished, or when the account has no CV', () => {
      component.setup = { ...incomplete, complete: true, missing: [] };
      fixture.detectChanges();
      expect(banner()).toBeNull();
      component.setup = { applies: false, complete: true, missing: [], total: 0 };
      fixture.detectChanges();
      expect(banner()).toBeNull();
      component.setup = null;
      fixture.detectChanges();
      expect(banner()).toBeNull();
    });

    it('asks the API for the status when the editor opens', () => {
      const spy = spyOn(TestBed.inject(CvSetupService), 'check').and.returnValue(of(incomplete));
      component.ngOnInit();
      expect(spy).toHaveBeenCalledWith(true);
      expect(component.setup).toEqual(incomplete);
    });

    it('once the CV is finished it opens the app at /DEF-USERS/home', () => {
      spyOn(TestBed.inject(CvSetupService), 'check').and.returnValue(of({ applies: true, complete: true, missing: [], total: 9 }));
      const nav = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
      component.previewAndFinish2();
      expect(nav).toHaveBeenCalledWith(['/DEF-USERS/home']);
      expect(component.setup?.complete).toBeTrue();
    });

    it('if the API says it is still unfinished, it stays on the editor and says what is missing', () => {
      spyOn(TestBed.inject(CvSetupService), 'check').and.returnValue(of(incomplete));
      const nav = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
      const warn = spyOn(TestBed.inject(NotificationsService), 'toastrWarning');
      component.previewAndFinish2();
      expect(nav).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith('Your CV is still missing: Summary, Date of birth.');
    });

    it('a failed status check does not trap the user on the editor after they finished', () => {
      spyOn(TestBed.inject(CvSetupService), 'check').and.returnValue(throwError(() => new Error('offline')));
      const nav = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));
      component.previewAndFinish2();
      expect(nav).toHaveBeenCalledWith(['/DEF-USERS/home']);
    });
  });
});

describe('UserCVComponent Home / Current country never shows "null"', () => {
  let component: UserCVComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [UserCVComponent]
    }).compileComponents();
    const fixture = TestBed.createComponent(UserCVComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function load(profile: any) {
    spyOn((component as any).userService, 'getProfileByBasicInfo').and.returnValue(of({ success: true, data: { photo_pic: '', ...profile } }));
    component.loadProfile2();
  }

  it('empty values from the API show as empty fields', () => {
    load({ home_country: null, current_location: 'null' });
    expect(component.countryControl1.value).toBe('');
    expect(component.countryControl2.value).toBe('');
  });

  it('undefined and blank values too', () => {
    load({ current_location: '   ' });
    expect(component.countryControl1.value).toBe('');
    expect(component.countryControl2.value).toBe('');
  });

  it('a real country is shown as is', () => {
    load({ home_country: 'Philippines', current_location: 'Japan' });
    expect(component.countryControl1.value).toBe('Philippines');
    expect(component.countryControl2.value).toBe('Japan');
  });

  it('saving with an empty country never sends the text "null"', () => {
    Object.defineProperty(component.firstFormGroup, 'invalid', { get: () => false });
    component.countryControl1.setValue(null);
    component.countryControl2.setValue('null');
    const save = spyOn((component as any).cvService, 'saveProfile').and.returnValue(of({ success: false }));
    component.saveProfile(1);
    const sent = save.calls.mostRecent().args[0] as FormData;
    expect(sent.get('home_country')).toBe('');
    expect(sent.get('current_location')).toBe('');
  });
});
