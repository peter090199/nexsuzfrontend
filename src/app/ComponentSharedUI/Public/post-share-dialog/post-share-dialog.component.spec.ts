import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { PostShareDialogComponent, sharePostText } from './post-share-dialog.component';
import { PostShareService } from 'src/app/services/post-share.service';
import { Router } from '@angular/router';

describe('PostShareDialogComponent', () => {
  const publicPost = {
    id: 7, posts_uuid: '11111111-2222-3333-4444-555555555555', fullname: 'Olive Sharer', caption: 'Hello world', status: 1,
    images: [], videos: [], can_share: true, permalink: 'http://app.test/posts/11111111-2222-3333-4444-555555555555',
    share_url: 'http://api.test/p/11111111-2222-3333-4444-555555555555',
  };

  beforeEach(() => sessionStorage.setItem('token', 'test-token'));   // signed in, unless a test says otherwise
  afterEach(() => sessionStorage.removeItem('token'));

  function create(post: any, mode: 'share' | 'edit' = 'share') {
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [PostShareDialogComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: { post, mode } }, { provide: MatDialogRef, useValue: { close: jasmine.createSpy('close') } }],
    });
    const fixture = TestBed.createComponent(PostShareDialogComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('offers Share to Feed and the other sites for a public post, with the link-preview address encoded', () => {
    const fixture = create(publicPost);
    const c = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;
    expect((el.querySelector('[data-testid="share-to-feed"]') as HTMLButtonElement).disabled).toBeFalse();
    expect((el.querySelector('#ps-link') as HTMLInputElement).value).toBe(publicPost.permalink);
    const enc = encodeURIComponent(publicPost.share_url);
    expect(c.facebookUrl).toBe(`https://www.facebook.com/sharer/sharer.php?u=${enc}`);
    expect(c.linkedinUrl).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`);
    expect(decodeURIComponent(c.whatsappUrl.split('text=')[1])).toBe(sharePostText(c.original) + '\n' + publicPost.share_url);
    expect(el.textContent).toContain('WhatsApp');
  });

  it('a friends-only post can only be copied, never shared outside', () => {
    const el = create({ ...publicPost, status: 2, can_share: false }).nativeElement as HTMLElement;
    expect((el.querySelector('[data-testid="share-to-feed"]') as HTMLButtonElement).disabled).toBeTrue();
    expect(el.textContent).toContain('Only public posts can be shared');
    expect(el.textContent).not.toContain('WhatsApp');
    expect(el.querySelector('#ps-link')).toBeTruthy();
  });

  it('a repost shows its original, not a copy', () => {
    const c = create({ ...publicPost, is_repost: true, caption: 'my words', shared: { available: true, posts_uuid: 'orig', fullname: 'Ada', caption: 'original' } })
      .componentInstance;
    expect(c.original.fullname).toBe('Ada');
    expect(c.original.caption).toBe('original');
  });

  it('Share to Feed posts my message once and closes with the new repost', () => {
    const fixture = create(publicPost);
    const c = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    http.match(() => true).forEach(r => r.flush({}));          // profile name request
    c.openComposer();
    c.caption = '  Worth reading  ';
    c.status = 2;
    c.submit();
    c.submit();                                                   // a double click does not send twice
    const req = http.expectOne(r => r.url.endsWith(`posts/${publicPost.posts_uuid}/repost`));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ caption: 'Worth reading', status: 2 });
    req.flush({ success: true, data: { posts_uuid: 'new' } });
    expect(TestBed.inject(MatDialogRef).close).toHaveBeenCalledWith({ reposted: { posts_uuid: 'new' } });
  });

  it('shows the server message when sharing is refused and stays open', () => {
    const fixture = create(publicPost);
    const c = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    http.match(() => true).forEach(r => r.flush({}));
    c.openComposer();
    c.submit();
    http.expectOne(r => r.url.includes('/repost')).flush({ success: false, message: 'Only public posts can be shared.' }, { status: 403, statusText: 'Forbidden' });
    expect(c.error).toBe('Only public posts can be shared.');
    expect(c.sending).toBeFalse();
    expect(TestBed.inject(MatDialogRef).close).not.toHaveBeenCalled();
  });

  it('edit mode opens the composer with my message and saves with PUT', () => {
    const fixture = create({ ...publicPost, is_repost: true, caption: 'old', status: 1, shared: { available: false } }, 'edit');
    const c = fixture.componentInstance;
    expect(c.step).toBe('compose');
    expect(c.caption).toBe('old');
    const http = TestBed.inject(HttpTestingController);
    http.match(r => !r.url.includes('/repost')).forEach(r => r.flush({}));
    c.caption = 'new';
    c.submit();
    const req = http.expectOne(r => r.url.includes('/repost'));
    expect(req.request.method).toBe('PUT');
    req.flush({ success: true, data: { caption: 'new' } });
    expect(TestBed.inject(MatDialogRef).close).toHaveBeenCalledWith({ updated: { caption: 'new' } });
  });

  it('the Share to Feed composer shows my profile photo and name', () => {
    const fixture = create(publicPost);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url.endsWith('getProfileData')).flush({ data: { photo_pic: 'http://api.test/storage/uploads/me.jpg' } });
    http.expectOne(r => r.url.endsWith('user/profile')).flush({ success: true, message: { fname: 'Pedro', lname: 'Y' } });
    fixture.componentInstance.openComposer();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect((el.querySelector('.ps-me-avatar') as HTMLImageElement).src).toBe('http://api.test/storage/uploads/me.jpg');
    expect(el.querySelector('.ps-me-who strong')?.textContent).toContain('Pedro Y');
  });

  it('copies the post link and confirms', async () => {
    const fixture = create(publicPost);
    const write = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    await fixture.componentInstance.copy();
    fixture.detectChanges();
    expect(write).toHaveBeenCalledWith(publicPost.permalink);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Link copied');
  });

  it('the API service sends one save request while one is running', () => {
    TestBed.configureTestingModule({ imports: [NexsuzTestingModule] });
    const svc = TestBed.inject(PostShareService);
    const http = TestBed.inject(HttpTestingController);
    svc.setSaved('u1', true).subscribe();
    svc.setSaved('u1', true).subscribe();
    http.expectOne(r => r.url.endsWith('posts/u1/save') && r.method === 'POST').flush({ success: true });
    http.verify();
  });

  it('a signed-out visitor can copy and share outside, but Share to Feed asks to sign in and comes back', () => {
    sessionStorage.removeItem('token');
    const fixture = create(publicPost);
    const c = fixture.componentInstance;
    TestBed.inject(HttpTestingController).expectNone(() => true);      // no profile requests for a visitor
    const nav = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    c.openComposer();
    expect(c.step).toBe('menu');
    expect(nav).toHaveBeenCalledWith(['/signin'], { queryParams: { returnUrl: '/p/' + publicPost.posts_uuid } });
    expect(fixture.nativeElement.textContent).toContain('WhatsApp');
  });

  describe('Facebook', () => {
    const click = (opts: MouseEventInit = {}) => new MouseEvent('click', { button: 0, cancelable: true, ...opts });

    it('opens the Facebook share page in a window on a computer (no login, no token) and then shows the help', () => {
      const fixture = create(publicPost);
      const c = fixture.componentInstance;
      const win: any = { opener: window };
      const open = spyOn(window, 'open').and.returnValue(win);
      spyOnProperty(c as any, 'isMobile').and.returnValue(false);
      const ev = click();
      c.openFacebook(ev);
      expect(open.calls.mostRecent().args[0]).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicPost.share_url)}`);
      expect(ev.defaultPrevented).withContext('only one window').toBeTrue();
      expect(win.opener).toBeNull();
      fixture.detectChanges();
      const help = fixture.nativeElement.querySelector('[data-testid="facebook-help"]') as HTMLElement;
      expect(help.textContent).toContain('Apps, websites and games');
      expect(help.querySelector('a')!.getAttribute('href')).toBe(c.facebookSettingsUrl);
    });

    it('a blocked window falls back to the normal link; phones always use the link (the Facebook app takes it)', () => {
      const c = create(publicPost).componentInstance;
      const open = spyOn(window, 'open').and.returnValue(null);
      const mobile = spyOnProperty(c as any, 'isMobile').and.returnValue(false);
      const blocked = click();
      c.openFacebook(blocked);
      expect(blocked.defaultPrevented).toBeFalse();

      mobile.and.returnValue(true);
      open.calls.reset();
      const phone = click();
      c.openFacebook(phone);
      expect(open).not.toHaveBeenCalled();
      expect(phone.defaultPrevented).toBeFalse();
      expect(c.fbHelp).toBeTrue();
    });

    it('Copy link for Facebook copies the link that carries the preview', async () => {
      const c = create(publicPost).componentInstance;
      const copy = spyOn(PostShareService, 'copy').and.resolveTo(true);
      await c.copyForFacebook();
      expect(copy).toHaveBeenCalledWith(publicPost.share_url);
      expect(c.copyState).toBe('facebook');
    });
  });
});
