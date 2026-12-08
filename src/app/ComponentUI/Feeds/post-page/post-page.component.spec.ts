import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router, UrlSegment } from '@angular/router';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { PostPageComponent } from './post-page.component';
import { postUuidMatcher } from 'src/app/app-routing.module';
import { PostShareActions } from 'src/app/ComponentSharedUI/Public/post-share-dialog/post-share-dialog.component';
import { of } from 'rxjs';
import { ExpandableTextComponent } from 'src/app/ComponentSharedUI/Public/expandable-text/expandable-text.component';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

const UUID = 'de6abfe8-aaf2-4bc8-8850-74af631517cc';

describe('Public post address /p/:uuid', () => {
  const seg = (...p: string[]) => p.map(x => new UrlSegment(x, {}));

  it('a UUID under /p is a post; anything else under /p stays the public profile', () => {
    expect(postUuidMatcher(seg('p', UUID))?.posParams?.['uuid'].path).toBe(UUID);
    expect(postUuidMatcher(seg('p', '723'))).toBeNull();
    expect(postUuidMatcher(seg('p', 'jane-doe'))).toBeNull();
    expect(postUuidMatcher(seg('p', UUID, 'x'))).toBeNull();
    expect(postUuidMatcher(seg('posts', UUID))).toBeNull();
  });
});

describe('PostPageComponent for a signed-out visitor', () => {
  let fixture: ComponentFixture<PostPageComponent>;
  let http: HttpTestingController;
  const share = jasmine.createSpy('openShare').and.returnValue(of(undefined));

  beforeEach(() => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('role');
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [PostPageComponent, ExpandableTextComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ uuid: UUID })) } },
        { provide: PostShareActions, useValue: { openShare: share, copyLink: () => {}, toggleSave: () => {} } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostPageComponent);
    fixture.detectChanges();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const publicReq = () => http.expectOne(r => r.url.endsWith('public/posts/' + UUID));

  it('opens a public post without signing in; Share works, Like and Comment ask to sign in and come back', () => {
    publicReq().flush({ success: true, data: { posts_uuid: UUID, fullname: 'Olive', caption: 'Hello', status: 1, images: [], videos: [], can_share: true } });
    fixture.detectChanges();
    expect(el().textContent).toContain('Hello');
    expect(el().querySelector('[data-testid="visitor-actions"]')).toBeTruthy();

    const nav = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    (el().querySelector('[data-testid="visitor-like"]') as HTMLButtonElement).click();
    expect(nav).toHaveBeenCalledWith(['/signin'], { queryParams: { returnUrl: '/p/' + UUID } });
    (el().querySelector('[data-testid="visitor-comment"]') as HTMLButtonElement).click();
    expect(nav).toHaveBeenCalledTimes(2);

    (el().querySelector('[data-testid="share-btn"]') as HTMLButtonElement).click();
    expect(share).toHaveBeenCalled();
  });

  it('a private, friends-only or deleted post shows that it is not available', () => {
    publicReq().flush({ success: false, message: 'not available' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(el().textContent).toContain("This post isn't available");
    expect(el().textContent).not.toContain('Hello');
  });

  it('a network problem offers to try again', () => {
    publicReq().flush('', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(el().textContent).toContain("We couldn't load this post");
  });
});
