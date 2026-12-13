import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpEventType } from '@angular/common/http';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';

import { PostUIComponent } from './post-ui.component';
import { PostUploadImagesService } from 'src/app/services/post-upload-images.service';
import { normalizeTopic } from '../post-topics';

const ok = (post: any = { id: 7 }) => of({ type: HttpEventType.Response, body: { success: true, message: 'ok', post } } as any);
const token = (value: string) => ({ value, chipInput: { clear: jasmine.createSpy('clear') } } as any);
const file = (name: string, type: string) => new File(['x'], name, { type });

describe('PostUIComponent topics and professional labels', () => {
  let component: PostUIComponent;
  let fixture: ComponentFixture<PostUIComponent>;
  let service: PostUploadImagesService;

  async function setup(data: any = null) {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PostUIComponent],
      providers: data ? [{ provide: MAT_DIALOG_DATA, useValue: data }] : [],
    }).compileComponents();
    fixture = TestBed.createComponent(PostUIComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(PostUploadImagesService);
    fixture.detectChanges();
  }
  const el = () => fixture.nativeElement as HTMLElement;
  const sent = (spy: jasmine.Spy) => spy.calls.mostRecent().args[0] as FormData;

  it('uses the professional labels', async () => {
    await setup();
    expect(el().querySelector('textarea')!.getAttribute('placeholder')).toBe('Share a professional update, insight, or experience...');
    expect(el().querySelector('.composer-title')!.textContent!.trim()).toBe('Create a post');
    expect(el().querySelector('.topics-title')!.textContent).toContain('Topics');
    expect(el().querySelector('.topic-input')!.getAttribute('placeholder')).toBe('Add professional topics');
    const tools = Array.from(el().querySelectorAll('.tool span')).map(s => s.textContent!.trim());
    expect(tools).toEqual(['Add photo', 'Add video']);
    expect(el().querySelector('.post-btn')!.textContent!.trim()).toBe('Publish post');
    expect(el().querySelector('textarea')!.getAttribute('maxlength')).toBe('5000');   // limit kept
  });

  it('normalizes topics like the server does', () => {
    expect(normalizeTopic('#career development')).toBe('CareerDevelopment');
    expect(normalizeTopic('##AI_ML!')).toBe('AI_ML');
    expect(normalizeTopic('#2026')).toBe('');
    expect(normalizeTopic('a'.repeat(51))).toBe('');
  });

  it('adds topics with Enter and comma, blocks duplicates, invalid ones and a 6th', async () => {
    await setup();
    const t = token('#Leadership');
    component.onTopicToken(t);
    expect(component.topics).toEqual(['Leadership']);
    expect(t.chipInput.clear).toHaveBeenCalled();

    // a comma typed on a phone keyboard (no separator key event)
    const input = document.createElement('input');
    input.value = 'hiring, career development,inno';
    component.onTopicTyping(input);
    expect(component.topics).toEqual(['Leadership', 'hiring', 'CareerDevelopment']);   // one word keeps its spelling
    expect(input.value).toBe('inno');                                     // the unfinished word stays in the box

    component.onTopicToken(token('#leadership'));                         // same topic, other case
    expect(component.topicError).toBe('#leadership is already added.');
    expect(component.topics.length).toBe(3);

    component.onTopicToken(token('#$$$'));
    expect(component.topicError).toContain('letters, numbers and _');

    component.addTopic('Innovation, Networking, Technology');
    expect(component.topics).toEqual(['Leadership', 'hiring', 'CareerDevelopment', 'Innovation', 'Networking']);
    expect(component.topicError).toBe('You can add up to 5 topics per post.');
    fixture.detectChanges();
    expect((el().querySelector('.topic-input') as HTMLInputElement).disabled).toBeTrue();
    expect(el().querySelector('.topic-suggestions')).toBeNull();          // no more suggestions at the limit

    component.removeTopic('hiring');
    expect(component.topics).not.toContain('hiring');
    expect(component.topicError).toBe('');
  });

  it('suggests the professional groups, then matches while typing (popular topics from the API too)', async () => {
    await setup();
    const suggest = spyOn(service, 'topicSuggestions').and.returnValue(of({ success: true, data: [{ topic: 'LeadershipCoaching', posts: 4 }] }));
    fixture.detectChanges();
    expect(component.topicSuggestions).toEqual(['CareerDevelopment', 'JobOpportunities', 'Hiring', 'ProfessionalGrowth', 'Workplace']);
    component.activeTopicGroup = 2;
    expect(component.topicSuggestions).toContain('ArtificialIntelligence');

    const input = document.createElement('input');
    input.value = '#lead';
    component.onTopicTyping(input);
    await new Promise(r => setTimeout(r, 320));   // the lookup waits for a pause in typing
    expect(suggest).toHaveBeenCalledWith('lead');
    expect(component.topicSuggestions).toEqual(['LeadershipCoaching', 'Leadership']);

    // clicking a suggestion adds it and it is no longer offered
    component.addTopic('Leadership');
    expect(component.topics).toEqual(['Leadership']);
    component.topicQuery = 'lead';
    expect(component.topicSuggestions).toEqual(['LeadershipCoaching']);
  });

  it('publishes a text post with its topics', async () => {
    await setup();
    const spy = spyOn(service, 'createPost').and.returnValue(ok());
    spyOn(component.dialogRef, 'close');
    component.postForm.patchValue({ caption: 'Excited to share our new release', status: 1 });
    component.addTopic('Technology, SoftwareDevelopment');

    component.postData();

    expect(sent(spy).get('caption')).toBe('Excited to share our new release');
    expect(JSON.parse(sent(spy).get('topics') as string)).toEqual(['Technology', 'SoftwareDevelopment']);
    expect(component.topics).toEqual([]);                                 // cleared after publishing
  });

  it('publishes photo and video posts with topics (uploads unchanged)', async () => {
    await setup();
    const spy = spyOn(service, 'createPost').and.returnValue(ok());
    spyOn(component.dialogRef, 'close');
    component.postForm.patchValue({ caption: '', status: 2 });
    component.onImagesSelected({ target: { files: [file('a.png', 'image/png')], value: 'x' } } as any);
    component.addTopic('Hiring');
    component.postData();
    expect(sent(spy).getAll('posts[]').length).toBe(1);
    expect(sent(spy).get('status')).toBe('2');
    expect(sent(spy).get('topics')).toBe('["Hiring"]');

    component.postForm.patchValue({ caption: '', status: 1 });
    component.selectedVideoFile = file('v.mp4', 'video/mp4');
    component.addTopic('Workplace');
    component.postData();
    expect(sent(spy).get('video')).toBeTruthy();
    expect(sent(spy).get('topics')).toBe('["Workplace"]');
  });

  it('a post with no topics sends an empty list', async () => {
    await setup();
    const spy = spyOn(service, 'createPost').and.returnValue(ok());
    spyOn(component.dialogRef, 'close');
    component.postForm.patchValue({ caption: 'Hello', status: 1 });
    component.postData();
    expect(sent(spy).get('topics')).toBe('[]');
  });

  it('editing loads the saved topics and sends the changed list (even when emptied)', async () => {
    await setup({ id: 9, transNo: 42, caption: 'Saved', status: 1, images: [], videos: [], topics: ['Leadership', 'Hiring'] });
    expect(component.topics).toEqual(['Leadership', 'Hiring']);
    expect(component.btnSave).toBe('Save changes');
    const spy = spyOn(service, 'updatePost').and.returnValue(ok());
    spyOn(component.dialogRef, 'close');

    component.removeTopic('Leadership');
    component.removeTopic('Hiring');
    component.postData();
    expect(sent(spy).get('topics')).toBe('[]');
  });
});
