import { Component, OnInit } from '@angular/core';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ProfessionalService } from 'src/app/services/SharedServices/professional.service';
import { AddEditLanguageComponent } from '../../ProfessionalDev/Edit/add-edit-language/add-edit-language.component';
import { MatDialog } from '@angular/material/dialog';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
@Component({
  selector: 'app-view-language-ui',
  templateUrl: './view-language-ui.component.html',
  styleUrls: ['./view-language-ui.component.css']
})
export class ViewLanguageUIComponent implements OnInit {

  constructor(private language: ProfessionalService,
    private alert: NotificationsService, private dialog: MatDialog,
    private languageService: CurriculumVitaeService
  ) { }

  formLanguage: any = [];
  ngOnInit(): void {
    this.loadData();

  }
  loadData() {
    this.languageService.getLanguages().subscribe({
      next: (res) => {
        if (res.success == true) {
          this.formLanguage = res.languages;
        } else {
          this.alert.toastrWarning(res.message);
        }
      }, 
      error: (err) => {
      //  console.error('API error:', err);
      },
    });
  }
  isDeleting = false;

  /** asks with the app's global warning pop-up, like the other CV sections */
  removelanguage(data: { id: number; language: string }): void {
    if (this.isDeleting) { return; }
    this.alert.popupWarning(data.language, 'Are you sure to delete this language?').then((result) => {
      if (!result.value) { return; }

      this.isDeleting = true;
      this.languageService.deleteLanguage(data.id).subscribe({
        next: (res) => {
          this.isDeleting = false;
          if (res?.success === false) { this.alert.toastrError(res.message); return; }
          this.formLanguage = this.formLanguage.filter((lang: { id: number; }) => lang.id !== data.id);
          this.alert.toastrSuccess(res?.message || 'Language deleted successfully.');
        },
        error: (err) => {
          this.isDeleting = false;
          this.alert.toastrError(err?.error?.message || 'Failed to delete the language.');
        }
      });
    });
  }

  removelanguagexx(id: number) {
        this.languageService.deleteLanguage(id).subscribe({
      next: (res) => {
        if (res.success == true) {
          this.alert.toastrSuccess(res.message);
          this.loadData();
        } else {
          this.alert.toastrWarning(res.message);
        }
      }, 
      error: (err) => {
      //  console.error('API error:', err);
      },
    });
    // this.alert.toastrSuccess("Successfuly Deleted!")
    // this.formLanguage.splice(index, 1);
  }


  editLanguage(index: number): void {
    const Edit = this.formLanguage[index];
    const dialogRef = this.dialog.open(AddEditLanguageComponent, {
      width: '500px',
      data: Edit
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.loadData();
      }
    });
  }
}
