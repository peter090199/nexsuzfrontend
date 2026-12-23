import { Component, EventEmitter, Inject, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, FormGroupDirective, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';

/** The one work experience form: opened with a saved record it edits it, opened without data it adds a new one. */
@Component({
  selector: 'app-add-edit-work-exprience',
  templateUrl: './add-edit-work-exprience.component.html',
  styleUrls: ['./add-edit-work-exprience.component.css']
})
export class AddEditWorkExprienceComponent implements OnInit {
  workForm!: FormGroup;
  isEdit = false;
  loading = false;
  /** the API refuses a completion date in the future */
  readonly today = new Date();
  /** after every successful save; the form stays open, so the list listens to this instead of the dialog closing */
  readonly saved = new EventEmitter<void>();
  @ViewChild(FormGroupDirective) private formDirective!: FormGroupDirective;

  constructor(
    public dialogRef: MatDialogRef<AddEditWorkExprienceComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: FormBuilder,
    private alert: NotificationsService,
    private cvServices: CurriculumVitaeService
  ) { }

  ngOnInit(): void {
    this.isEdit = !!this.data?.id;
    const text = [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)];
    this.workForm = this.fb.group({
      company_name: [this.data?.company_name || '', text],
      position: [this.data?.position || '', text],
      job_description: [this.data?.job_description || '', [Validators.required, Validators.pattern(/\S/)]],
      date_completed: [this.toDate(this.data?.date_completed), Validators.required],
    });
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  submitForm(): void {
    if (this.loading) { return; }
    if (this.workForm.invalid) {
      this.workForm.markAllAsTouched();   // shows which fields are missing
      return;
    }

    const value = this.workForm.value;
    const work = {
      company_name: value.company_name.trim(),
      position: value.position.trim(),
      job_description: value.job_description.trim(),
      date_completed: this.toDbDate(value.date_completed),
    };
    const request: Observable<any> = this.isEdit
      ? this.cvServices.updateWorkExperience(this.data.id, work)
      : this.cvServices.saveEmployment([work]);

    this.loading = true;
    request.subscribe({
      next: (res) => {
        this.loading = false;
        if (!res.success) { this.alert.toastrWarning(res.message); return; }
        // the API skips a work experience that is already on the list (same company, position and date) and still answers success
        if (!this.isEdit && res.inserted === 0) {
          this.alert.toastrWarning('This work experience is already on your list.');
          return;
        }
        this.alert.toastrSuccess(this.isEdit ? 'Work experience updated successfully.' : 'Work experience added successfully.');
        this.saved.emit();
        // Add: blank for the next one. Edit: keeps the values just saved.
        this.formDirective.resetForm(this.isEdit
          ? { ...work, date_completed: value.date_completed }
          : { company_name: '', position: '', job_description: '', date_completed: null });
      },
      error: (err) => {
        this.loading = false;   // the form stays open with what was typed
        const errors: any = err?.error?.errors;
        const first = errors ? (Object.values(errors)[0] as string[])?.[0] : null;
        this.alert.toastrError(first || err?.error?.message || 'Failed to save the work experience.');
      }
    });
  }

  /** 'YYYY-MM-DD' from the API -> that same day in local time (new Date(text) reads it as UTC: a day off in some zones) */
  private toDate(value: any): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  private toDbDate(d: Date): string {
    return `${d.getFullYear()}-${('0' + (d.getMonth() + 1)).slice(-2)}-${('0' + d.getDate()).slice(-2)}`;
  }
}
