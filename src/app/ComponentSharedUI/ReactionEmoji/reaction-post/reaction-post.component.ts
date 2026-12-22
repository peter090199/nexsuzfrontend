import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SharedRoutinesService } from 'src/app/services/Function/shared-routines.service';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { AuthService } from 'src/app/services/auth.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ClientsService } from 'src/app/services/Networking/clients.service';
import { ReactionEmojiService } from 'src/app/services/Reaction/reaction-emoji.service';
import { CommentService } from 'src/app/services/comment/comment.service';


@Component({
  selector: 'app-reaction-post',
  templateUrl: './reaction-post.component.html',
  styleUrls: ['./reaction-post.component.css']
})
export class ReactionPostComponent implements OnInit {
  postId: number = 0;
  /** what the list is for: a post (data = post id) or a comment / reply (data = { type, ref }) */
  target: { type: 'post' | 'comment' | 'reply'; ref: any } = { type: 'post', ref: 0 };

  constructor(private reactionService: ReactionEmojiService, private authService: AuthService,
    @Inject(MAT_DIALOG_DATA) public data: any, private alert: NotificationsService, private clientsService: ClientsService,
    private commentService: CommentService, private sharedRoutines: SharedRoutinesService,
    private dialogRef: MatDialogRef<ReactionPostComponent>, private profile: ProfileService,
  ) {
    // same size wherever it is opened from (feeds, home, post page, comments...): 600px on desktop; the app-wide
    // overlay rule caps it at 96vw on smaller screens
    if (typeof this.dialogRef?.updateSize === 'function') { this.dialogRef.updateSize('600px'); }
    if (data && typeof data === 'object') {
      this.target = { type: data.type, ref: data.ref };
    } else {
      this.postId = data;
      this.target = { type: 'post', ref: data };
    }
  }

  isLoading: boolean = false;
  skeletonRows = Array(6); // show 6 skeletons
  react: any[] = [];
  reactionIconMap: Record<string, string> = {
    Sad: '😢',
    Wow: '😮',
    Like: '👍',
    Love: '❤️',
    Haha: '😂',
    Angry: '😡',
    Care: '🤗',
  };

  allPersons2: any[] = [];
  currentUserCode: any;


  ngOnInit(): void {
    this.currentUserCode = this.authService.getAuthCode();
    this.getReactionByPostId();
    this.getPeopleRecentActivity();
  }

  users: any;
  peopleRecentActivity: any = [];
allPersonsList: any[] = [];

getPeopleRecentActivity(): void {
  if (this.isLoading) return;

  this.isLoading = true;
  this.currentUserCode = this.authService.getAuthCode();

  this.clientsService.getPeopleRecentActivity().subscribe({
    next: (res) => {
      // Make sure follow_status exists
      this.allPersonsList = res.data.map((person: any) => ({
        ...person,
        follow_status: person.follow_status || 'not_following'
      }));

      this.isLoading = false;
    },
    error: (err) => {
      console.error('Error loading suggestions:', err);
      this.alert.toastrError('❌ Failed to load suggestions.');
      this.isLoading = false;
    }
  });
}

getReactionByPostId(): void {
  this.isLoading = true;
  const request$ = this.target.type === 'post'
    ? this.reactionService.getReactionByPostId(this.postId)
    : this.commentService.reactors(this.target.type, this.target.ref);
  request$.subscribe({
    next: (res) => {
      this.react = res.react || [];
      this.allPersonsList = res.allPersons || this.allPersonsList;
      this.isLoading = false;
    },
    error: (err) => {
      console.error('Error fetching reactions:', err);
      this.isLoading = false;
    }
  });
}

  /** every reactor once, each carrying the reaction they gave (for the badge on their photo) */
  get allPersons() {
    const map = new Map<number, any>();
    for (const group of this.react) {
      for (const person of group.person) {
        if (!map.has(person.code)) {
          map.set(person.code, { ...person, reaction: group.reaction });
        }
      }
    }
    return Array.from(map.values());
  }
  get totalCount(): number {
    return this.react.reduce((acc, cur) => acc + cur.count, 0);
  }

  /** 'All' or one reaction name: the tab that is open */
  activeTab = 'All';

  /** the rows of the open tab */
  get visiblePeople(): any[] {
    if (this.activeTab === 'All') { return this.allPersons; }
    const group = this.react.find(g => g.reaction === this.activeTab);
    return (group?.person || []).map((p: any) => ({ ...p, reaction: group.reaction }));
  }

  emoji(reaction: string): string {
    return this.reactionIconMap[reaction] || '👍';
  }

  reactionLabel(reactionGroup: any): string {
    return `${this.emoji(reactionGroup.reaction)} ${reactionGroup.count}`;
  }

  trackByCode(_: number, person: any): any { return person.code; }


  /** the reactor's profile page, for the signed-in role */
  profileRoute(code: string | number): any[] {
    return this.sharedRoutines.getProfileRoute(String(code));
  }

  /** close the popup when a profile link is followed */
  close(): void {
    this.dialogRef.close();
  }

  AddConnect(code: string, fullName: string, follow_status: string, id: number): void {
    if (!code) {
      this.alert.toastrWarning('⚠️ No user code provided.');
      return;
    }

    const currentStatus = follow_status || 'none';
    let confirmMessage = '';
    let successAction = '';

    switch (currentStatus) {
      case 'not_following':
        confirmMessage = 'Send a follow request to this user?';
        successAction = 'Follow request sent.';
        break;
      case 'pending':
        confirmMessage = 'Cancel your pending follow request?';
        successAction = 'Follow request canceled.';
        break;
      case 'accepted':
        confirmMessage = 'Unfollow this user?';
        successAction = 'Unfollowed successfully.';
        break;
    }

    this.alert.popupWarning(fullName, confirmMessage).then((result) => {
      if (result.value) {
        const action$ = currentStatus === 'accepted'
          ? this.profile.Unfollow(id)
          : this.profile.AddFollow(code);

        action$.subscribe({
          next: (res: any) => {
            if (res.status === true || res.success === true) {
              this.alert.toastrSuccess(successAction);
              this.getReactionByPostId();   // the rows' Connect / Pending / Connected labels
            } else {
              this.alert.toastrError(res.message || 'Action failed.');
            }
          },
          error: (err: any) => {
            this.alert.toastrError(err.error?.message || 'Something went wrong.');
            console.error(err);
          }
        });
      }
    });
  }



}
