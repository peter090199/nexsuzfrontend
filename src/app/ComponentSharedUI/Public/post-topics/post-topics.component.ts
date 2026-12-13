import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { topicLink } from '../post-topics';

/**
 * A post's topics under its content: "#Leadership #Hiring". Each one opens the home feed filtered to that topic
 * (posts the viewer may see, public ones from anyone). Nothing is drawn when the post has no topics.
 */
@Component({
  selector: 'app-post-topics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="pt" *ngIf="topics?.length" aria-label="Post topics">
      <ng-container *ngFor="let t of topics">
        <a *ngIf="link; else plain" class="pt-tag" [routerLink]="link" [queryParams]="{ topic: t }"
          [attr.aria-label]="'See posts about ' + t">#{{ t }}</a>
        <ng-template #plain><span class="pt-tag">#{{ t }}</span></ng-template>
      </ng-container>
    </nav>
  `,
  styles: [`
    :host { display: block; }
    .pt { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 8px 0 2px; min-width: 0; }
    .pt-tag { font-size: 13.5px; font-weight: 700; color: #0a66c2; text-decoration: none; overflow-wrap: anywhere; border-radius: 4px; }
    a.pt-tag:hover { text-decoration: underline; color: #004182; }
    a.pt-tag:focus-visible { outline: 2px solid #0a66c2; outline-offset: 2px; }
    @media (max-width: 480px) { .pt-tag { font-size: 13px; line-height: 1.9; } }
  `]
})
export class PostTopicsComponent {
  @Input() topics: string[] | null | undefined = [];
  readonly link = topicLink();
}
