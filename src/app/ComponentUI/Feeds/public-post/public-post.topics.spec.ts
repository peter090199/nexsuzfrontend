import { BehaviorSubject, of } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, Router } from '@angular/router';

import { PublicPostComponent } from './public-post.component';
import { PostTopicsComponent } from 'src/app/ComponentSharedUI/Public/post-topics/post-topics.component';
import { PostUploadImagesService } from 'src/app/services/post-upload-images.service';

const post = (id: number, topics: string[] = []) => ({ id, posts_uuid: 'u' + id, caption: 'post ' + id, images: [], videos: [], status: 1, topics });

describe('PublicPostComponent topics', () => {
  let fixture: ComponentFixture<PublicPostComponent>;
  let component: PublicPostComponent;
  let query$: BehaviorSubject<ParamMap>;
  let getFeed: jasmine.Spy;

  beforeEach(async () => {
    query$ = new BehaviorSubject(convertToParamMap({}));
    sessionStorage.setItem('role', 'DEF-USERS');
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublicPostComponent, PostTopicsComponent],
      providers: [{ provide: ActivatedRoute, useValue: { queryParamMap: query$.asObservable(), snapshot: { queryParamMap: convertToParamMap({}) } } }],
    }).compileComponents();
    getFeed = spyOn(TestBed.inject(PostUploadImagesService), 'getFeed').and.callFake((_p: number, _n: number, topic = '') =>
      of({ success: true, data: topic ? [post(3, [topic])] : [post(1, ['Leadership', 'Hiring']), post(2)] }));
    fixture = TestBed.createComponent(PublicPostComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });
  afterEach(() => sessionStorage.removeItem('role'));

  const el = () => fixture.nativeElement as HTMLElement;

  it('shows each post\'s topics under its content as links to the posts about them', () => {
    expect(getFeed).toHaveBeenCalledWith(1, 10, '');
    const links = Array.from(el().querySelectorAll('app-post-topics a.pt-tag')) as HTMLAnchorElement[];
    expect(links.map(a => a.textContent!.trim())).toEqual(['#Leadership', '#Hiring']);
    expect(links[0].getAttribute('href')).toBe('/DEF-USERS/home?topic=Leadership');
    expect(el().querySelector('[data-testid="topic-banner"]')).toBeNull();
  });

  it('?topic= loads the posts about that topic with a banner, and clearing goes back to the feed', () => {
    query$.next(convertToParamMap({ topic: '#Leadership' }));
    fixture.detectChanges();

    expect(getFeed).toHaveBeenCalledWith(1, 10, 'Leadership');
    expect(component.topic).toBe('Leadership');
    expect(el().querySelector('[data-testid="topic-banner"]')!.textContent).toContain('#Leadership');
    expect(component.posts.map(p => p.id)).toEqual([3]);

    const nav = spyOn(TestBed.inject(Router), 'navigate');
    component.clearTopic();
    expect(nav.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ queryParams: { topic: null } }));
  });

  it('a live new post does not slip into a topic list', () => {
    query$.next(convertToParamMap({ topic: 'Hiring' }));
    fixture.detectChanges();
    (component as any).echoService.newPostSubject.next({ id: 99, images: [], videos: [] });   // a live post arrives
    expect(component.newPostsAvailable).toBeFalse();
  });

  it('an edited post shows its new topics straight away', () => {
    (component as any).applyEditedPost({ id: 1, caption: 'edited', status: 1, images: [], videos: [], topics: ['Innovation'] });
    expect(component.posts[0].topics).toEqual(['Innovation']);
  });
});

describe('PostTopicsComponent', () => {
  it('draws nothing without topics, and plain text for visitors who are not signed in', async () => {
    sessionStorage.removeItem('role');
    await TestBed.configureTestingModule({ imports: [NexsuzTestingModule], declarations: [PostTopicsComponent] }).compileComponents();
    const f = TestBed.createComponent(PostTopicsComponent);
    f.componentInstance.topics = [];
    f.detectChanges();
    expect(f.nativeElement.querySelector('.pt')).toBeNull();

    const g = TestBed.createComponent(PostTopicsComponent);
    g.componentInstance.topics = ['Networking'];
    g.detectChanges();
    expect(g.nativeElement.querySelector('a')).toBeNull();
    expect(g.nativeElement.querySelector('span.pt-tag').textContent).toBe('#Networking');
  });
});
