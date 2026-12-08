import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ExpandableTextComponent } from './expandable-text.component';

const LONG = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1} with #hiring and an emoji \u{1F680}`).join('\n\n');

@Component({
  template: `
    <div style="width: 320px; font: 14px Verdana; line-height: 21px">
      <app-expandable-text *ngFor="let p of posts" [text]="p.caption" [lines]="5" [(expanded)]="p.expanded"></app-expandable-text>
    </div>`
})
class HostComponent {
  posts: any[] = [
    { caption: 'Short post #nexsuz \u{1F44B}' },
    { caption: LONG },
    { caption: LONG },
  ];
}

describe('ExpandableTextComponent (post text: Show more / Show less)', () => {
  let fixture: ComponentFixture<HostComponent>;
  const items = () => Array.from(fixture.nativeElement.querySelectorAll('app-expandable-text')) as HTMLElement[];
  const btn = (i: number) => items()[i].querySelector('[data-testid="show-more"]') as HTMLButtonElement | null;
  const text = (i: number) => items()[i].querySelector('.xt-text') as HTMLElement;
  const five = (i: number) => (parseFloat(getComputedStyle(text(i)).lineHeight) || 21) * 5 + 2;
  const settle = () => { fixture.detectChanges(); tick(); fixture.detectChanges(); };

  beforeEach(fakeAsync(() => {
    TestBed.configureTestingModule({ declarations: [HostComponent, ExpandableTextComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    settle();
  }));
  afterEach(() => fixture.nativeElement.remove());

  it('a short post is shown whole, with no Show more', fakeAsync(() => {
    expect(btn(0)).toBeNull();
    expect(text(0).textContent).toContain('Short post #nexsuz \u{1F44B}');
  }));

  it('a long post shows about five lines and Show more', fakeAsync(() => {
    expect(btn(1)?.textContent?.trim()).toBe('Show more');
    expect(text(1).clientHeight).toBeLessThanOrEqual(five(1));
    expect(text(1).scrollHeight).toBeGreaterThan(text(1).clientHeight);
  }));

  it('Show more shows everything, Show less collapses again; posts are independent', fakeAsync(() => {
    btn(1)!.click(); settle();
    expect(fixture.componentInstance.posts[1].expanded).toBeTrue();
    expect(text(1).clientHeight).toBeGreaterThan(five(1));
    expect(btn(1)?.textContent?.trim()).toBe('Show less');
    expect(btn(1)?.getAttribute('aria-expanded')).toBe('true');
    expect(btn(2)?.textContent?.trim()).toBe('Show more');          // the other long post did not open
    expect(fixture.componentInstance.posts[2].expanded).toBeFalsy();

    btn(1)!.click(); settle();
    expect(btn(1)?.textContent?.trim()).toBe('Show more');
    expect(text(1).clientHeight).toBeLessThanOrEqual(five(1));
  }));

  it('keeps line breaks, paragraphs, emojis and hashtags exactly as typed', fakeAsync(() => {
    expect(text(1).textContent).toBe(LONG);
    expect(getComputedStyle(text(1)).whiteSpace).toBe('pre-line');
  }));

  it('re-checks when the text changes (a short post edited into a long one)', fakeAsync(() => {
    fixture.componentInstance.posts[0] = { caption: LONG };
    settle();
    expect(btn(0)?.textContent?.trim()).toBe('Show more');
  }));
});
