import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges,
  OnDestroy, Output, SimpleChanges, ViewChild
} from '@angular/core';

/**
 * Post text with "Show more" / "Show less" (feed cards, profile posts, the post page, the original inside a repost).
 *  - Collapsed it shows `lines` lines (CSS line-clamp); the button appears only when the text really overflows,
 *    measured from the rendered text, so short posts are never cut and nothing depends on character counts.
 *  - Line breaks, paragraphs, emojis and #hashtags are kept exactly as typed (white-space: pre-line, plain text).
 *  - Each post keeps its own state; bind [(expanded)] to the post so the state survives the list re-rendering.
 *  - Re-measured when the text changes and when its width changes (rotation, window resize, sidebar).
 */
@Component({
  selector: 'app-expandable-text',
  templateUrl: './expandable-text.component.html',
  styleUrls: ['./expandable-text.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpandableTextComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() text: string | null | undefined = '';
  /** lines shown while collapsed */
  @Input() lines = 5;
  @Input() expanded = false;
  @Output() expandedChange = new EventEmitter<boolean>();

  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;
  /** the collapsed text is cut off (so "Show more" is offered) */
  overflowing = false;
  private resize?: ResizeObserver;
  private lastWidth = 0;

  constructor(private cdr: ChangeDetectorRef, private zone: NgZone, private host: ElementRef<HTMLElement>) { }

  ngOnChanges(c: SimpleChanges): void {
    if (c['text'] || c['lines']) { this.measureSoon(); }
  }

  ngAfterViewInit(): void {
    this.measureSoon();                                  // after this check: measuring changes what is shown
    if (typeof ResizeObserver !== 'undefined') {
      this.zone.runOutsideAngular(() => {
        this.resize = new ResizeObserver(entries => {
          const w = Math.round(entries[0]?.contentRect.width || 0);
          if (w && w !== this.lastWidth) { this.lastWidth = w; this.zone.run(() => this.measure()); }
        });
        this.resize.observe(this.box.nativeElement);
      });
    }
  }

  ngOnDestroy(): void { this.resize?.disconnect(); }

  private measureSoon(): void { setTimeout(() => this.measure()); }

  /** compare the full height with the clamped height; while expanded keep the button (it says Show less) */
  measure(): void {
    const el = this.box?.nativeElement;
    if (!el) { return; }
    if (this.expanded) {
      // would it overflow if collapsed? measure a clamped copy of the height from the line height
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 21;
      this.setOverflowing(el.scrollHeight > lh * this.lines + 2);
      return;
    }
    this.setOverflowing(el.scrollHeight > el.clientHeight + 1);
  }

  private setOverflowing(v: boolean): void {
    if (v !== this.overflowing) { this.overflowing = v; this.cdr.markForCheck(); }
  }

  toggle(ev: Event): void {
    ev.stopPropagation();
    this.expanded = !this.expanded;
    this.expandedChange.emit(this.expanded);
    this.cdr.markForCheck();
    // Show less on a long post you scrolled through: bring its start back into view instead of leaving you mid-feed
    if (!this.expanded) {
      setTimeout(() => {
        const top = this.host.nativeElement.getBoundingClientRect().top;
        if (top < 0) { this.host.nativeElement.scrollIntoView({ block: 'start', behavior: 'auto' }); }
      });
    }
  }
}
