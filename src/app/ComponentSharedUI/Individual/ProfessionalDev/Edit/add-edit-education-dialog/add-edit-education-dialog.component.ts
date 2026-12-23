import { Component, EventEmitter, Inject, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, FormGroupDirective, ValidationErrors, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/** the end may not come before the start (checked once both dates are complete, as the API does) */
function endNotBeforeStart(group: AbstractControl): ValidationErrors | null {
  const v = group.value;
  if (!v.start_month || !v.start_year || !v.end_month || !v.end_year) { return null; }
  const start = Number(v.start_year) * 12 + MONTHS.indexOf(v.start_month);
  const end = Number(v.end_year) * 12 + MONTHS.indexOf(v.end_month);
  return end < start ? { endBeforeStart: true } : null;
}

/** The one education form: opened with a saved record it edits it, opened without data it adds a new one. */
@Component({
  selector: 'app-add-edit-education-dialog',
  templateUrl: './add-edit-education-dialog.component.html',
  styleUrls: ['./add-edit-education-dialog.component.css']
})
export class AddEditEducationDialogComponent implements OnInit {
  educationForm!: FormGroup;
  startYears: number[] = [];
  endYears: number[] = [];
  loading = false;
  isEdit = false;
  /** after every successful save; the form stays open, so the list listens to this instead of the dialog closing */
  readonly saved = new EventEmitter<void>();
  @ViewChild(FormGroupDirective) private formDirective!: FormGroupDirective;

  months = MONTHS;
  educationStatusOptions = [
    { value: 'graduate', label: 'Graduate' },
    { value: 'undergraduate', label: 'Undergraduate' },
    { value: 'ongoing', label: 'Ongoing' },
  ];

  constructor(
    public dialogRef: MatDialogRef<AddEditEducationDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private alert: NotificationsService,
    private fb: FormBuilder,
    private educationServices: CurriculumVitaeService
  ) {
    const currentYear = new Date().getFullYear();
    for (let year = currentYear + 10; year >= 1900; year--) {   // an ongoing course may end in the future
      this.endYears.push(year);
      if (year <= currentYear) { this.startYears.push(year); }
    }
  }

  ngOnInit(): void {
    this.isEdit = !!this.data?.id;
    const text = [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)];
    const status = String(this.data?.status || '').trim().toLowerCase();

    // records imported from a CV can have no dates: those stay editable, a new one must have them
    const date = this.isEdit ? [] : [Validators.required];

    this.educationForm = this.fb.group({
      id: [this.data?.id ?? null],
      highest_education: [this.data?.highest_education || '', text],
      school_name: [this.data?.school_name || '', text],
      start_month: [this.data?.start_month || '', date],
      start_year: [this.data?.start_year || '', date],
      end_month: [this.data?.end_month || '', date],
      end_year: [this.data?.end_year || '', date],
      status: [this.educationStatusOptions.some(o => o.value === status) ? status : '', Validators.required],
    }, { validators: endNotBeforeStart });

    if (!this.isEdit) {
      // still studying: there may be no end date yet
      this.educationForm.get('status')!.valueChanges.subscribe(value => {
        for (const name of ['end_month', 'end_year']) {
          const control = this.educationForm.get(name)!;
          control.setValidators(value === 'ongoing' ? [] : date);
          control.updateValueAndValidity();
        }
      });
    }
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  /** Add: blank again for the next one. Edit: the values just saved (blank would overwrite the record on the next save). */
  private resetForm(savedValues: any): void {
    const blank = {
      id: null, highest_education: '', school_name: '', start_month: '', start_year: '', end_month: '', end_year: '', status: ''
    };
    this.formDirective.resetForm(this.isEdit ? savedValues : blank);   // also clears the red "required" marks
  }

  submitForm(): void {
    if (this.loading) { return; }
    if (this.educationForm.invalid) {
      this.educationForm.markAllAsTouched();   // shows which fields are missing
      return;
    }

    const e = this.educationForm.value;
    const education = {
      ...e,
      highest_education: e.highest_education.trim(),
      school_name: e.school_name.trim(),
      start_month: e.start_month || null, start_year: e.start_year || null,
      end_month: e.end_month || null, end_year: e.end_year || null,
    };

    this.loading = true;
    this.educationServices.saveEducations({ educations: [education] }).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success === true) {
          this.alert.toastrSuccess(this.isEdit ? 'Education updated successfully.' : 'Education added successfully.');
          this.saved.emit();
          this.resetForm(education);
        } else {
          this.alert.toastrWarning(res.message);
        }
      },
      error: (err) => {
        this.loading = false;           // the form stays open with everything that was typed
        const errors: any = err?.error?.errors;
        const first = errors ? (Object.values(errors)[0] as string[])?.[0] : null;
        this.alert.toastrError(first || err?.error?.message || 'Something went wrong while saving.');
      }
    });
  }
}
