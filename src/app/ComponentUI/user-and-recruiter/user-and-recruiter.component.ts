// import { Component, OnInit } from '@angular/core';
// import { AuthService } from 'src/app/services/auth.service';
// import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
// import { NotificationsService } from 'src/app/services/Global/notifications.service';
// import { ClientsService } from 'src/app/services/Networking/clients.service';
// import { ProfileService } from 'src/app/services/Profile/profile.service';

// @Component({
//   selector: 'app-user-and-recruiter',
//   templateUrl: './user-and-recruiter.component.html',
//   styleUrls: ['./user-and-recruiter.component.css']
// })
// export class UserAndRecruiterComponent implements OnInit {

//   isLoading = false;
//   skeletonRows: number[] = [];
//   hasMoreData = true;
//   people: any[] = [];
//   peopleInvites: any[] = [];
//   peopleRecentActivity: any[] = [];
//   currentUserCode: string = '';
//   cnt: number = 0;
//   limit = 10;
//   page = 1;


//   constructor(private clientsService: ClientsService, private authService: AuthService,
//     private alert: NotificationsService, private profile: ProfileService,
//     private sharedRoutines: SharedRoutinesService

//   ) { }

//   ngOnInit(): void {
//     this.loadTabData(0);
//   }


//   loadTabData(index: number): void {
//     if (index === 0) {
//       this.getPeopleyoumayknow();
//       this.getPeopleRecentActivity();
//     }
//     else {
//       this.getPeopleRecentActivity();
//     }
//   }


//   getPeopleRecentActivity(): void {
//     if (this.isLoading || !this.hasMoreData) return;

//     this.isLoading = true;
//     this.currentUserCode = this.authService.getAuthCode();
//     this.skeletonRows = Array.from({ length: this.limit }, (_, i) => i);

//     this.clientsService.getPeopleRecentActivity().subscribe({
//       next: (res) => {
//         this.skeletonRows = [];
//         const newData = (res.data || []).map((person: any) => ({
//           ...person,
//           follow_status: person.follow_status || 'not_following',
//           follow_id: person.follow_id || null,
//           role_code: person.role_code
//         }));

//         this.peopleRecentActivity.push(...newData);
//         this.page++;
//         this.hasMoreData = newData.length === this.limit;
//         this.isLoading = false;
//       },
//       error: (err) => {
//         console.error('Error loading recent activity:', err);
//         this.alert.toastrError('❌ Failed to load recent activity.');
//         this.isLoading = false;
//       }
//     });
//   }



//   getPeopleyoumayknow(): void {
//     this.currentUserCode = this.authService.getAuthCode();

//     this.clientsService.getPeopleyoumayknow().subscribe({
//       next: (res) => {
//         this.people = res.data;
//         this.cnt = res.count || 0;
//       },
//       error: (err) => {
//         console.error('Error loading suggestions:', err);
//         this.alert.toastrError('❌ Failed to load suggestions.');
//       }
//     });
//   }

//    AddConnect(code: string, fullName: string, follow_status: string, id: number): void {
//     if (!code) {
//       this.alert.toastrWarning('⚠️ No user code provided.');
//       return;
//     }

//     let confirmMessage = '';
//     let successAction = '';
//     switch (follow_status) {
//       case 'not_following':
//         confirmMessage = 'Send a follow request to this user?';
//         successAction = 'Follow request sent.';
//         break;
//       case 'pending':
//         confirmMessage = 'Cancel your pending follow request?';
//         successAction = 'Follow request canceled.';
//         break;
//       case 'accepted':
//         confirmMessage = 'Unfollow this user?';
//         successAction = 'Unfollowed successfully.';
//         break;
//     }

//     this.alert.popupWarning(fullName, confirmMessage).then((result) => {
//       if (result.value) {
//         const action$ =
//           follow_status === 'accepted'
//             ? this.profile.Unfollow(id)
//             : this.profile.AddFollow(code);
//          this.getPeopleRecentActivity();
//         action$.subscribe({
//           next: (res) => {
//             if (res.status === true || res.success === true) {
//               this.alert.toastrSuccess(res.message);

//              // ✅ Update UI without reloading
//               this.peopleRecentActivity = this.peopleRecentActivity.map(p =>
//                 p.code === code ? { ...p, follow_status: res.follow_status} : p
//               );
//               this.people = this.people.map(p =>
//                 p.code === code ? { ...p, follow_status: res.follow_status} : p
//               );

//             } else {
//               this.alert.toastrError(res.message || 'Action failed.');
//             }
//           },
//           error: (err) => {
//             this.alert.toastrError(err.error?.message || 'Something went wrong.');
//             console.error(err);
//           }
//         });


//       }
//     });
//   }



//   onScroll(event: any): void {
//     const { scrollTop, scrollHeight, clientHeight } = event.target;
//     if (scrollTop + clientHeight >= scrollHeight - 100 && !this.isLoading && this.hasMoreData) {
//       this.getPeopleyoumayknow();
//     }
//   }





// }




import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { AuthService } from 'src/app/services/auth.service';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ClientsService } from 'src/app/services/Networking/clients.service';
import { ProfileService } from 'src/app/services/Profile/profile.service';


/** one vocabulary for the buttons: not_following | pending | connect_back | accepted (the API may say none / connected / null) */
export function normaliseFollowStatus(s: any): 'not_following' | 'pending' | 'connect_back' | 'accepted' {
  return s === 'accepted' || s === 'connected' ? 'accepted' : s === 'pending' ? 'pending' : s === 'connect_back' ? 'connect_back' : 'not_following';
}

@Component({
  selector: 'app-user-and-recruiter',
  templateUrl: './user-and-recruiter.component.html',
  styleUrls: ['./user-and-recruiter.component.scss']
})
export class UserAndRecruiterComponent implements OnInit {

  /** total suggestions, for the "People you may know" count on the My Network page */
  @Output() countChange = new EventEmitter<number>();

  isLoading = false;        // first page on its way (no placeholder cards: the list simply appears)
  isLoadingMore = false;
  loaded = false;           // "No data found" only after the answer, never while loading
  loadError = false;
  hasMoreData = false;
  private nextCursor: string | null = null;
  private dismissing = new Set<string>();

  people: any[] = [];
  peopleRecentActivity: any[] = [];
  peopleInvites: any[] = [];

  /** after blocking someone, take them out of the lists on this screen at once */
  removeBlocked(code: any): void {
    const before = this.people.length;
    this.people = (this.people || []).filter((p: any) => String(p.code) !== String(code));
    this.peopleRecentActivity = (this.peopleRecentActivity || []).filter((p: any) => String(p.code) !== String(code));
    if (this.people.length < before) { this.setCount(this.cnt - 1); }
  }

  currentUserCode = '';
  cnt = 0;
  limit = 10;
  page = 1;
  role = '';

  constructor(
    private clientsService: ClientsService,
    private authService: AuthService,
    private alert: NotificationsService,
    private profile: ProfileService,
    public sharedRoutines: SharedRoutinesService
  ) { }

  ngOnInit(): void {
    this.currentUserCode = this.authService.getAuthCode();
    this.role = sessionStorage.getItem('role') || 'user';
    // only the suggestions: "Based on recent activity" has its own panel and loads its own list
    this.getPeopleyoumayknow();
  }

  private setCount(n: number): void {
    this.cnt = Math.max(0, n);
    this.countChange.emit(this.cnt);
  }

  private toCard(person: any): any {
    return { ...person, follow_status: normaliseFollowStatus(person.follow_status), follow_id: person.follow_id || null, role_code: person.role_code };
  }

  /** first 10, ranked by the server */
  getPeopleyoumayknow(): void {
    if (this.isLoading) { return; }
    this.isLoading = true;
    this.loadError = false;
    this.clientsService.getPeopleyoumayknow().subscribe({
      next: (res) => {
        this.people = this.unique((res?.data || []).map((p: any) => this.toCard(p)));
        this.nextCursor = res?.meta?.next_cursor || null;
        this.hasMoreData = !!res?.meta?.has_more && !!this.nextCursor;
        this.setCount(res?.count ?? this.people.length);
        this.isLoading = false;
        this.loaded = true;
      },
      error: (err) => {
        console.error(err);
        this.isLoading = false;
        this.loaded = true;
        this.loadError = true;
        this.alert.toastrError('❌ Failed to load suggestions.');
      }
    });
  }

  /** Load more: the next 10 after the last card; the cards already shown stay as they are */
  loadMore(): void {
    if (this.isLoading || this.isLoadingMore || !this.hasMoreData || !this.nextCursor) { return; }
    this.isLoadingMore = true;
    this.clientsService.getPeopleyoumayknow(this.nextCursor).subscribe({
      next: (res) => {
        this.people = this.unique([...this.people, ...(res?.data || []).map((p: any) => this.toCard(p))]);
        this.nextCursor = res?.meta?.next_cursor || null;
        this.hasMoreData = !!res?.meta?.has_more && !!this.nextCursor;
        if (res?.count != null) { this.setCount(res.count); }
        this.isLoadingMore = false;
      },
      error: (err) => {
        console.error(err);
        this.isLoadingMore = false;
        this.alert.toastrError('❌ Failed to load more suggestions.');
      }
    });
  }

  /** "Remove suggestion": the card goes only once the server has remembered it */
  dismiss(person: any): void {
    const code = String(person?.code ?? '');
    if (!code || this.dismissing.has(code) || code === String(this.currentUserCode)) { return; }
    this.dismissing.add(code);
    this.clientsService.dismissSuggestion(code).subscribe({
      next: (res) => {
        this.dismissing.delete(code);
        if (res?.success) {
          this.people = this.people.filter(p => String(p.code) !== code);
          this.setCount(this.cnt - 1);
          if (!this.people.length && this.hasMoreData) { this.loadMore(); }
        } else {
          this.alert.toastrError(res?.message || 'Could not remove this suggestion.');
        }
      },
      error: (err) => {
        this.dismissing.delete(code);
        this.alert.toastrError(err?.error?.message || 'Could not remove this suggestion.');
      }
    });
  }

  isDismissing(person: any): boolean { return this.dismissing.has(String(person?.code)); }

  trackByCode(_: number, person: any): string { return String(person?.code); }

  /** never the same person twice */
  private unique(list: any[]): any[] {
    const seen = new Set<string>();
    return list.filter(p => { const k = String(p.code); if (seen.has(k)) { return false; } seen.add(k); return true; });
  }

  AddConnect(
    code: string,
    fullName: string,
    follow_status: string,
    id: number
  ): void {

    if (!code) {

      this.alert.toastrWarning(
        '⚠️ No user code provided.'
      );

      return;
    }

    let confirmMessage = '';

    switch (follow_status) {

      case 'not_following':
        confirmMessage = 'Send a follow request to this user?';
        break;

      case 'pending':
        confirmMessage = 'Cancel your pending follow request?';
        break;

      case 'accepted':
        confirmMessage = 'Remove this connection?';
        break;

      case 'connect_back':
        confirmMessage = 'Accept this connection request?';
        break;
    }

    if (follow_status === 'accepted' && !id) {
      this.alert.toastrWarning('Please refresh the page and try again.');
      return;
    }

    this.alert
      .popupWarning(fullName, confirmMessage)
      .then((result) => {

        if (!result.value) return;

        const action$ =
          follow_status === 'accepted'
            ? this.profile.Unfollow(id)
            : this.profile.AddFollow(code);

        action$.subscribe({

          next: (res) => {

            if (res.status || res.success) {

              this.alert.toastrSuccess(
                res.message || 'Success'
              );

              const updatedStatus = normaliseFollowStatus(res.follow_status);
              const updatedId = updatedStatus === 'not_following' ? null : (res.follow_id ?? null);

              this.peopleRecentActivity =
                this.peopleRecentActivity.map(person => {

                  if (String(person.code) === String(code)) {

                    return {
                      ...person,
                      follow_status: updatedStatus,
                      id: updatedId
                    };
                  }

                  return person;
                });

              this.people =
                this.people.map(person => {

                  if (String(person.code) === String(code)) {

                    return {
                      ...person,
                      follow_status: updatedStatus,
                      id: updatedId
                    };
                  }

                  return person;
                });

            } else {

              this.alert.toastrError(
                res.message || 'Action failed.'
              );
            }
          },

          error: (err) => {

            console.error(err);

            this.alert.toastrError(
              err?.error?.message ||
              'Something went wrong.'
            );
          }

        });

      });
  }


  getProfileRoute(code: string): any[] {
    return [
      `/${this.role}/profile`,
      code
    ];
  }

}
