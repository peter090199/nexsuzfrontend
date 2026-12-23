import { Component, EventEmitter, Inject, OnInit, Optional, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, FormGroupDirective, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';

/** suggestions only: any other skill can be typed */
const SUGGESTED_SKILLS: string[] = [
  "Network Configuration",
  "Network Protocols (TCP/IP, UDP, HTTP, DNS, etc.)",
  "Network Security",
  "Firewall Management",
  "VPN Setup and Management",
  "Wi-Fi and LAN/WAN Configuration",
  "Cloud Networking",
  "Network Troubleshooting and Diagnostics",
  "Routing and Switching",
  "Load Balancing and Failover",
  "DNS Management",
  "Network Performance Optimization",
  "Network Automation",
  "Network Monitoring and Analysis",
  "QoS (Quality of Service) Management",
  "SDN (Software-Defined Networking)",
  "VLAN Configuration",
  "Network Virtualization",
  "IP Address Management (IPAM)",
  "Packet Analysis",
  "IT Specialist",
  "Front End Developer",
  "Back End Developer",
  "Full Stack Developer"
];

/** The one skill form: opened with a saved skill it edits it, opened without data it adds a new one. */
@Component({
  selector: 'app-add-edit-skills',
  templateUrl: './add-edit-skills.component.html',
  styleUrls: ['./add-edit-skills.component.css']
})
export class AddEditSkillsComponent implements OnInit {
  skillForm!: FormGroup;
  filteredSkills!: Observable<string[]>;
  isEdit = false;
  loading = false;
  /** after every successful save; the form stays open, so the list listens to this instead of the dialog closing */
  readonly saved = new EventEmitter<void>();
  @ViewChild(FormGroupDirective) private formDirective!: FormGroupDirective;

  constructor(
    public dialogRef: MatDialogRef<AddEditSkillsComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: FormBuilder,
    private alert: NotificationsService,
    private cvServices: CurriculumVitaeService
  ) { }

  ngOnInit(): void {
    this.isEdit = !!this.data?.id;
    this.skillForm = this.fb.group({
      skills: [this.data?.skills || '', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)]],
    });
    this.filteredSkills = this.skillForm.get('skills')!.valueChanges.pipe(
      startWith(''),   // all suggestions until something is typed
      map(value => {
        const typed = String(value || '').trim().toLowerCase();
        return SUGGESTED_SKILLS.filter(skill => skill.toLowerCase().includes(typed));
      })
    );
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  submitForm(): void {
    if (this.loading) { return; }
    if (this.skillForm.invalid) {
      this.skillForm.markAllAsTouched();
      return;
    }

    const skills = this.skillForm.value.skills.trim();
    const request: Observable<any> = this.isEdit
      ? this.cvServices.updateSkills(this.data.id, { skills })
      : this.cvServices.saveSkills([{ skills }]);

    this.loading = true;
    request.subscribe({
      next: (res) => {
        this.loading = false;
        if (!res.success) { this.alert.toastrError(res.message); return; }
        // the API skips a skill that is already on the list and still answers success
        if (!this.isEdit && Array.isArray(res.inserted) && res.inserted.length === 0) {
          this.alert.toastrWarning('This skill is already on your list.');
          return;
        }
        this.alert.toastrSuccess(this.isEdit ? 'Skill updated successfully.' : 'Skill added successfully.');
        this.saved.emit();
        // Add: blank for the next one. Edit: keeps the value just saved.
        this.formDirective.resetForm({ skills: this.isEdit ? skills : '' });
      },
      error: (err) => {
        this.loading = false;   // the form stays open with what was typed
        this.alert.toastrError(err?.error?.message || 'Failed to save the skill.');
      }
    });
  }
}
