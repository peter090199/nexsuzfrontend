import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush } from '@angular/core/testing';

import { AddLanguageUIComponent } from './add-language-ui.component';

describe('AddLanguageUIComponent', () => {
  let component: AddLanguageUIComponent;
  let fixture: ComponentFixture<AddLanguageUIComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ AddLanguageUIComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AddLanguageUIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('AddLanguageUIComponent autocomplete', () => {
  let fixture: ComponentFixture<AddLanguageUIComponent>;
  let component: AddLanguageUIComponent;
  let input: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],          // real Material chips + autocomplete
      declarations: [AddLanguageUIComponent]
    }).compileComponents();
    fixture = TestBed.createComponent(AddLanguageUIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input');
  });

  function type(text: string) {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    flush();
  }

  function pick(label: string) {
    const options = Array.from(document.querySelectorAll('mat-option')) as HTMLElement[];
    options.find(o => o.textContent!.trim() === label)!.click();
    fixture.detectChanges();
    flush();
  }

  it('Alb -> Albanian: the chip stays and the search text is cleared', fakeAsync(() => {
    type('Alb');
    pick('Albanian');
    expect(component.languages).toEqual(['Albanian']);
    expect(input.value).toBe('');
    expect(component.languageCtrl.value).toBeNull();
  }));

  it('the next language can be typed and added straight away, keeping the first chip', fakeAsync(() => {
    type('Alb'); pick('Albanian');
    type('Fren'); pick('French');
    expect(component.languages).toEqual(['Albanian', 'French']);
    expect(input.value).toBe('');
  }));

  it('does not add the same language twice', fakeAsync(() => {
    type('Alb'); pick('Albanian');
    component.add({ value: 'albanian', chipInput: { clear: () => {} } } as any);
    expect(component.languages).toEqual(['Albanian']);
  }));

  it('only the selected language leaves the suggestion list', fakeAsync(() => {
    type('Alb'); pick('Albanian');
    let list: string[] = [];
    component.filteredLanguages.subscribe(l => list = l).unsubscribe();
    expect(list).not.toContain('Albanian');
    expect(list).toEqual(component.allLanguages.filter(l => l !== 'Albanian'));   // every other language is still offered
  }));

  it('a removed language is suggested again', fakeAsync(() => {
    type('Alb'); pick('Albanian');
    component.remove('Albanian');
    let list: string[] = [];
    component.filteredLanguages.subscribe(l => list = l).unsubscribe();
    expect(list).toContain('Albanian');
  }));

  it('Add saves the selected languages', fakeAsync(() => {
    const save = spyOn((component as any).languageService, 'saveLanguages').and.returnValue({ subscribe: () => {} });
    type('Alb'); pick('Albanian');
    component.save();
    expect(save).toHaveBeenCalledWith([{ language: 'Albanian' }]);
  }));
});
