import { Subject, of, throwError } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';

import { PublicPostComponent } from './public-post.component';
import { HttpTestingController } from '@angular/common/http/testing';
import { LoadingService } from 'src/app/services/Global/loading.service';
import { PostUploadImagesService } from 'src/app/services/post-upload-images.service';
import { EchoService } from 'src/app/services/echo.service';

const post = (id: number, over: any = {}) => ({ id, posts_uuid: 'u' + id, caption: 'post ' + id, images: [], videos: [], status: 1,
  created_at: '2026-12-24 10:00:' + String(id).padStart(2, '0'), ...over });
const answer = (...rows: any[]) => of({ success: true, data: rows });

describe('PublicPostComponent live feed', () => {
  let fixture: ComponentFixture<PublicPostComponent>;
  let component: PublicPostComponent;
  let live$: Subject<any>;
  let getFeed: jasmine.Spy;
  let getNew: jasmine.Spy;
  let page: HTMLElement;

  beforeEach(async () => {
    live$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublicPostComponent],
      providers: [{ provide: EchoService, useValue: { newPost$: live$.asObservable() } }],
    }).compileComponents();
    const api = TestBed.inject(PostUploadImagesService);
    getFeed = spyOn(api, 'getFeed').and.returnValue(answer(post(2), post(1)));
    getNew = spyOn(api, 'getNewPosts').and.returnValue(answer(post(3), post(2)));
  });
  afterEach(() => page?.remove());

  /** the feed inside the app shell's scrolling area */
  const init = (scrollTop = 0) => {
    fixture = TestBed.createComponent(PublicPostComponent);
    component = fixture.componentInstance;
    page = document.createElement('div');
    page.className = 'page-content';
    page.style.cssText = 'height:200px;overflow-y:auto';
    const tall = document.createElement('div');
    tall.style.height = '3000px';
    page.append(fixture.nativeElement, tall);
    document.body.appendChild(page);
    fixture.detectChanges();
    page.scrollTop = scrollTop;
  };
  const signal = () => { live$.next({ transNo: 9, code: 5, status: 1 }); tick(400); fixture.detectChanges(); };
  const ids = () => component.posts.map(p => p.id);
  const pill = () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid="new-posts"]') as HTMLButtonElement | null;

  it('at the top a new post appears by itself, once, with its real content from the API', fakeAsync(() => {
    init(); const second = component.posts[0]; signal();
    expect(getNew).toHaveBeenCalledOnceWith('2026-12-24 10:00:02');
    expect(ids()).toEqual([3, 2, 1]);
    expect(component.posts[0].caption).toBe('post 3');
    expect(component.posts[1]).toBe(second);          // the cards already there are untouched (open comments stay open)
    expect(pill()).toBeNull();
    signal();
    expect(getNew.calls.mostRecent().args).toEqual(['2026-12-24 10:00:03']);
    expect(ids()).toEqual([3, 2, 1]);
    discardPeriodicTasks();
  }));

  it('further down it waits behind a button; the button shows it', fakeAsync(() => {
    init(800); signal();
    expect(ids()).toEqual([2, 1]);
    expect(pill()!.textContent).toContain('1 new post');
    pill()!.click(); fixture.detectChanges();
    expect(ids()).toEqual([3, 2, 1]);
    expect(pill()).toBeNull();
    discardPeriodicTasks();
  }));

  it('scrolling back to the top shows the waiting posts', fakeAsync(() => {
    init(800); signal();
    page.scrollTop = 0; page.dispatchEvent(new Event('scroll'));
    expect(ids()).toEqual([3, 2, 1]);
    discardPeriodicTasks();
  }));

  it('does not move the page while a comment is being written', fakeAsync(() => {
    init();
    const box = document.createElement('textarea');
    fixture.nativeElement.appendChild(box); box.focus();
    signal();
    expect(ids()).toEqual([2, 1]);
    expect(pill()).not.toBeNull();
    discardPeriodicTasks();
  }));

  it('my own post shows wherever I am', fakeAsync(() => {
    getNew.and.returnValue(answer(post(3, { is_owner: true })));
    init(800); component.checkMyNewPost(); tick(400);
    expect(ids()).toEqual([3, 2, 1]);
    discardPeriodicTasks();
  }));

  it('a post this viewer may not see changes nothing, and several signals make one request', fakeAsync(() => {
    getNew.and.returnValue(answer(post(2)));
    init(); live$.next({}); live$.next({}); signal();
    expect(getNew).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual([2, 1]);
    expect(pill()).toBeNull();
    discardPeriodicTasks();
  }));

  it('the background look does not light the loading bar; loading the feed does', () => {
    getNew.and.callThrough();
    TestBed.inject(PostUploadImagesService).getNewPosts('2026-12-24 10:00:02').subscribe();
    const req = TestBed.inject(HttpTestingController).expectOne(r => r.url.includes('posts/followed?since=2026-12-24%2010%3A00%3A02')).request;
    const bar = TestBed.inject(LoadingService);
    expect(bar.tracks(req.method, req.url)).toBeFalse();
    expect(bar.tracks('GET', 'http://x/api/posts/followed')).toBeTrue();
  });

  it('looks every 30 seconds without the live connection, and a failed look does not stop it', fakeAsync(() => {
    getNew.and.returnValue(throwError(() => ({ status: 0 })));
    init(); tick(30400);
    expect(getNew).toHaveBeenCalledTimes(1);
    expect(component.loadError).toBe('');
    getNew.and.returnValue(answer(post(3)));
    tick(30000);
    expect(ids()).toEqual([3, 2, 1]);
    fixture.destroy(); tick(60000);
    expect(getNew).toHaveBeenCalledTimes(2);
  }));

  it('very many new posts: the feed is reloaded instead of leaving a gap', fakeAsync(() => {
    getNew.and.returnValue(answer(...Array.from({ length: 20 }, (_, i) => post(50 - i))));
    init(); getFeed.calls.reset(); getFeed.and.returnValue(answer(post(50), post(49)));
    signal();
    expect(getFeed).toHaveBeenCalledOnceWith(1, 10, '');
    expect(ids()).toEqual([50, 49]);
    discardPeriodicTasks();
  }));

  it('Load more never repeats a post after new ones came in', fakeAsync(() => {
    getFeed.and.returnValue(answer(...Array.from({ length: 10 }, (_, i) => post(20 - i))));
    getNew.and.returnValue(answer(post(21)));
    init(); signal();
    getFeed.and.returnValue(answer(post(11), post(10), post(9)));
    component.loadMore();
    expect(getFeed.calls.mostRecent().args[0]).toBe(2);
    expect(ids()).toEqual([21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9]);
    discardPeriodicTasks();
  }));
});
