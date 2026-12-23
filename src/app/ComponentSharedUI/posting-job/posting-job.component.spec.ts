import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PostingJobComponent } from './posting-job.component';

describe('PostingJobComponent', () => {
  let component: PostingJobComponent;
  let fixture: ComponentFixture<PostingJobComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ PostingJobComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PostingJobComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('the closed question type box shows an icon and its label once, not the icon name as text', async () => {
    if (!component.questions.length) { component.addQuestion(); }
    for (const t of component.questionTypes) {
      component.questions.at(0).get('question_type')!.setValue(t.value);
      fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
      const box = fixture.nativeElement.querySelector('.qtype .mat-select-value') as HTMLElement;
      const icon = box.querySelector('mat-icon')!;
      expect(icon.textContent).toBe(t.icon);
      expect(box.textContent!.replace(t.icon, '').trim()).toBe(t.label);
    }
  });
});
