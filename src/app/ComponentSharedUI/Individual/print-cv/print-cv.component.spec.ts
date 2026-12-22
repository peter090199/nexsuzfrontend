import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
import { PrintCVComponent, cvFullDate, cvMonthName, cvMonthYear } from './print-cv.component';

describe('PrintCVComponent', () => {
  let component: PrintCVComponent;
  let fixture: ComponentFixture<PrintCVComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ PrintCVComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PrintCVComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shares the link the API built, not a signed-in page of this browser', async () => {
    const service = TestBed.inject(CurriculumVitaeService);
    spyOn(service, 'getShareLink').and.returnValue(of({ success: true, url: 'https://www.nexsuz.com/cv/721/sig' }));
    const nativeShare = jasmine.createSpy('share').and.resolveTo();
    Object.defineProperty(navigator, 'share', { value: nativeShare, configurable: true });

    await component.share();
    delete (navigator as any).share;

    expect(nativeShare.calls.mostRecent().args[0].url).toBe('https://www.nexsuz.com/cv/721/sig');
  });
});

describe('PrintCVComponent opened from a share link', () => {
  let service: jasmine.SpyObj<CurriculumVitaeService>;

  function open(response: any): ComponentFixture<PrintCVComponent> {
    service = jasmine.createSpyObj<CurriculumVitaeService>('CurriculumVitaeService',
      ['getSharedCV', 'sharedCvUrl', 'getProfileCV', 'getDataCV', 'getShareLink']);
    service.getSharedCV.and.returnValue(response);
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PrintCVComponent],
      providers: [
        { provide: MatDialogRef, useValue: null }, // a routed page, not a dialog
        { provide: CurriculumVitaeService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ code: '721', signature: 'sig' }) } } }
      ]
    });
    const fixture = TestBed.createComponent(PrintCVComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('loads that CV only, with none of the viewer\'s own data or owner buttons', () => {
    const fixture = open(of({ success: true, message: [{ code: 721, fname: 'Ann', lname: 'Lee', lines: {} }] }));
    const el: HTMLElement = fixture.nativeElement;

    expect(service.getSharedCV).toHaveBeenCalledWith('721', 'sig');
    expect(service.getProfileCV).not.toHaveBeenCalled();
    expect(service.getDataCV).not.toHaveBeenCalled();
    expect(el.querySelector('h1')?.textContent).toContain('Ann Lee');
    for (const label of ['Edit CV', 'Share CV', 'CV settings', 'Finish and save CV']) {
      expect(el.querySelector(`[aria-label="${label}"]`)).withContext(label).toBeNull();
    }
    expect(el.querySelector('[aria-label="Download CV as PDF"]')).not.toBeNull();
  });

  it('says so when the link is not valid, and never shows a cached CV', () => {
    localStorage.setItem('Headers', JSON.stringify([{ fname: 'Someone', lname: 'Else' }]));
    const fixture = open(throwError(() => ({ status: 404 })));
    const text = fixture.nativeElement.textContent;
    localStorage.removeItem('Headers');

    expect(text).toContain('not valid or the CV is no longer available');
    expect(text).not.toContain('Someone');
    expect(text).not.toContain('Edit CV');
  });
});

describe('CV dates', () => {
  it('reads saved dates as written, in "Month Year"', () => {
    expect(cvMonthYear('2024-06-01')).toBe('June 2024');               // no time-zone shift to May
    expect(cvMonthYear('2023-01-15 00:00:00')).toBe('January 2023');
    expect(cvMonthYear('12/31/2024')).toBe('December 2024');
    expect(cvFullDate('1990-03-05')).toBe('March 5, 1990');
  });

  it('never prints null, undefined or invalid dates', () => {
    for (const v of [null, undefined, '', 'null', 'undefined', 'Invalid Date', '2024-13-01', 'soon']) {
      expect(cvMonthYear(v)).toBe('');
      expect(cvFullDate(v)).toBe('');
    }
  });

  it('understands month names and numbers', () => {
    expect(cvMonthName('August')).toBe('August');
    expect(cvMonthName('aug')).toBe('August');
    expect(cvMonthName('6')).toBe('June');
    expect(cvMonthName('Ju')).toBe('');
    expect(cvMonthName('null')).toBe('');
  });
});

describe('PrintCVComponent shows every saved CV field', () => {
  let fixture: ComponentFixture<PrintCVComponent>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [PrintCVComponent]
    }).compileComponents();
    const cv = TestBed.inject(CurriculumVitaeService);
    spyOn(cv, 'getDataCV').and.returnValue(of({ message: { photo_pic: null } }));
    spyOn(cv, 'getShareLink').and.returnValue(of({ url: '' }));
    spyOn(cv, 'getProfileCV').and.returnValue(of({ success: true, message: [{
      code: 7, fname: 'Ana', mname: 'Cruz', lname: 'Reyes', email: 'ana@x.test', contact_no: '0917', profession: 'Nurse',
      date_birth: '1990-03-05', home_country: 'Philippines', home_state: 'Cebu', current_location: 'null', current_state: 'Tokyo',
      summary: 'Caring nurse.', email_visibility: 0, contact_visibility: 0,
      lines: {
        education: [
          { highest_education: 'BS Nursing', school_name: 'UP', start_month: 'August', start_year: 2019, end_month: 'June', end_year: 2023, status: 'graduate' },
          { highest_education: 'MA Nursing', school_name: 'UST', start_month: 'August', start_year: 2024, end_month: 'June', end_year: 2027, status: 'ongoing' }
        ],
        employment: [
          { company_name: 'City Hospital', position: 'Staff Nurse', job_description: 'Ward care', date_completed: '2024-06-01' },
          { company_name: 'Clinic', position: 'Head Nurse', job_description: 'null', date_completed: null }
        ],
        training: [{ training_title: 'BLS', training_provider: 'Red Cross', date_completed: '2023-02-10' }],
        seminar: [{ seminar_title: 'Infection Control', seminar_provider: 'DOH', date_completed: '2022-11-20' }],
        certificate: [{ certificate_title: 'RN License', certificate_provider: 'PRC', date_completed: '2023-08-01' }],
        skills: [{ skills: 'IV therapy' }], language: [{ language: 'Tagalog' }]
      }
    }] }));
    fixture = TestBed.createComponent(PrintCVComponent);
    fixture.detectChanges();
  });

  it('name with middle name, personal details and summary', () => {
    const t = text();
    expect(t).toContain('Ana Cruz Reyes');
    expect(t).toContain('March 5, 1990');
    expect(t).toContain('Cebu, Philippines');
    expect(t).toContain('Tokyo');
    expect(t).toContain('Caring nurse.');
    expect(t).toContain('IV therapy');
    expect(t).toContain('Tagalog');
  });

  it('education start and end dates, Present for ongoing, saved end date kept', () => {
    const t = text();
    expect(t).toContain('August 2019 – June 2023');
    expect(t).toContain('Graduate');
    expect(t).toContain('August 2024 – Present');
    expect(t).toContain('Expected to finish June 2027');
  });

  it('work experience, training, seminar and certificate dates', () => {
    const t = text();
    expect(t).toContain('Until June 2024');
    expect(t).toContain('Present');
    expect(t).toContain('February 2023');
    expect(t).toContain('November 2022');
    expect(t).toContain('August 2023');
    expect(t).toContain('Red Cross');
    expect(t).toContain('PRC');
  });

  it('never shows the text null, undefined or Invalid Date', () => {
    const t = text();
    expect(t).not.toMatch(/\bnull\b|\bundefined\b|Invalid Date/i);
  });
});
