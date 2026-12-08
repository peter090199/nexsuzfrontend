import { Component, EventEmitter, Input, Output } from '@angular/core';
import { SharedOriginal } from 'src/app/services/post-share.service';
import { privacyOf } from '../post-privacy';
import { profileLink } from '../profile-link';

/**
 * The original post inside a repost (and in the share popup): author, time, caption and media, framed.
 * Nothing is copied: it is the original as the server returns it, and opens the original's own page.
 * When the original was deleted or the viewer may no longer see it, a short notice is shown instead.
 */
@Component({
  selector: 'app-shared-post-preview',
  templateUrl: './shared-post-preview.component.html',
  styleUrls: ['./shared-post-preview.component.css']
})
export class SharedPostPreviewComponent {
  @Input() original: SharedOriginal | null = null;
  /** compact: caption clamped, at most two pictures, no video player (share popup) */
  @Input() compact = false;
  /** link the card to the original's page */
  @Input() linked = true;
  @Output() openImage = new EventEmitter<{ images: any[]; index: number }>();

  readonly privacyOf = privacyOf;
  /** Show more / Show less on the original's text */
  captionOpen = false;

  get images(): any[] { return (this.original?.images || []).slice(0, this.compact ? 2 : 4); }
  get more(): number { return Math.max(0, (this.original?.images || []).length - this.images.length); }
  /** the original author's profile (not inside the share popup, where links are off) */
  get author(): any[] | null { return this.linked ? profileLink(this.original?.author_code, this.original?.role_code) : null; }
  get link(): any[] | null { return this.linked && this.original?.posts_uuid ? ['/posts', this.original.posts_uuid] : null; }

  image(i: number, ev: Event): void {
    if (this.compact || !this.openImage.observers.length) { return; }
    ev.preventDefault();
    ev.stopPropagation();
    this.openImage.emit({ images: this.original?.images || [], index: i });
  }
}
