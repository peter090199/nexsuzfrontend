import { Injectable } from '@angular/core';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { AddEditEducationDialogComponent } from 'src/app/ComponentSharedUI/Individual/ProfessionalDev/Edit/add-edit-education-dialog/add-edit-education-dialog.component';
import { ProfessionalService } from '../SharedServices/professional.service';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root'
})
export class NotificationsService {
  constructor(
    private toastr: ToastrService,
    private dialog: MatDialog,
    private dataService: ProfessionalService
  ) { }

  private readonly toastOpts = { timeOut: 3000, extendedTimeOut: 1000 };

  toastrSuccess(msg: string): void {
    Swal.fire({
      toast: true,              // one line: check icon + message side by side
      position: 'top-end',
      title: msg,
      icon: 'success',
      showConfirmButton: false,
      timer: 1500
    });
  }

  toastrError(msg: any) {
    this.toastr.error(msg, undefined, this.toastOpts);
  }

  toastrWarning(msg: any) {
    this.toastr.warning(msg, undefined, this.toastOpts);
  }

  toastrInfo(msg: any) {
    this.toastr.info(msg, undefined, this.toastOpts);
  }

  popupWarning(title: string, text: string) {
    return Swal.fire({
      title: title,
      text: text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No'
    });
  }

  /** Deleting my own chat message: for everyone, only for me, or keep it (null) */
  popupDeleteMessage(): Promise<'everyone' | 'me' | null> {
    return Swal.fire({
      title: 'Delete message?',
      text: 'Delete it for everyone in this chat, or only for you?',
      icon: 'warning',
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: 'Delete for everyone',
      denyButtonText: 'Delete for me',
      cancelButtonText: 'Cancel'
    }).then(result => result.isConfirmed ? 'everyone' : result.isDenied ? 'me' : null);
  }

  popup(title: string, text: string) {
    return Swal.fire({
      title: title,
      text: text,
      icon: 'warning'
    });
  }

  popupWarning3Buttons(title: string, text: string) {
    return Swal.fire({
      title: title,
      text: text,
      icon: 'warning',
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: 'Yes',
      denyButtonText: 'Yes, Remove All',
      cancelButtonText: 'No'
    });
  }

  popupWarningDiscard(title: string): Promise<string> {
    return Swal.fire({
      title: title,
      text: 'Do you want to save the changes?',
      showDenyButton: true,
      confirmButtonText: 'Yes',
      denyButtonText: 'No'
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire('Saved!', '', 'success');
        this.refreshFormData();
        return 'confirmed';
      } else if (result.isDenied) {
        const dialogConfig = new MatDialogConfig();
        dialogConfig.width = '500px';
        const dialogRef = this.dialog.open(AddEditEducationDialogComponent, dialogConfig);

        dialogRef.afterClosed().subscribe(() => {
          this.refreshFormData();
        });

        return 'denied';
      }

      return 'cancelled';
    });
  }

  refreshFormData() {
    return this.dataService.getDataEducation();
  }

  toastPopUp(msg: string) {
    return Swal.fire({
      text: msg,
      icon: 'success'
    });
  }

  toastPopUpError(msg: string) {
    return Swal.fire({
      text: msg,
      icon: 'warning'
    });
  }
}