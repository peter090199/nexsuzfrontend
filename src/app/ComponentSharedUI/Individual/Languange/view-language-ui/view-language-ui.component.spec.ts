import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { ViewLanguageUIComponent } from './view-language-ui.component';

describe('ViewLanguageUIComponent', () => {
  let component: ViewLanguageUIComponent;
  let fixture: ComponentFixture<ViewLanguageUIComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ ViewLanguageUIComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ViewLanguageUIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('lists one card per language in a single column, each with its own delete button', () => {
    component.formLanguage = [{ id: 1, language: 'English' }, { id: 2, language: 'Cebuano' }];
    fixture.detectChanges();
    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.language-item'));
    expect(items.map(i => i.querySelector('p')!.textContent)).toEqual(['English', 'Cebuano']);
    expect(items[1].getBoundingClientRect().top).toBeGreaterThanOrEqual(items[0].getBoundingClientRect().bottom);
    expect(items[1].getBoundingClientRect().left).toBe(items[0].getBoundingClientRect().left);
    const remove = spyOn(component, 'removelanguage');
    items[1].querySelector('button')!.click();
    expect(remove).toHaveBeenCalledWith({ id: 2, language: 'Cebuano' });
  });

  describe('delete', () => {
    const english = { id: 1, language: 'English' };
    let alert: NotificationsService;
    let api: jasmine.Spy;
    beforeEach(() => {
      alert = TestBed.inject(NotificationsService);
      api = spyOn(TestBed.inject(CurriculumVitaeService), 'deleteLanguage').and.returnValue(of({ success: true, message: 'ok' }));
      component.formLanguage = [english, { id: 2, language: 'Cebuano' }];
    });
    async function remove(answer: boolean) {
      const ask = spyOn(alert, 'popupWarning').and.resolveTo({ value: answer } as any);
      component.removelanguage(english);
      await fixture.whenStable();
      expect(ask).toHaveBeenCalledWith('English', jasmine.stringMatching('delete this language'));
    }

    it('asks with the global warning pop-up; No keeps the language', async () => {
      await remove(false);
      expect(api).not.toHaveBeenCalled();
      expect(component.formLanguage.length).toBe(2);
    });

    it('Yes deletes it and says so', async () => {
      const ok = spyOn(alert, 'toastrSuccess');
      await remove(true);
      expect(api).toHaveBeenCalledWith(1);
      expect(component.formLanguage.map((l: any) => l.id)).toEqual([2]);
      expect(ok).toHaveBeenCalledWith('ok');
    });

    it('a refused delete keeps the language and shows the reason', async () => {
      api.and.returnValue(throwError(() => ({ error: { message: 'Language not found!' } })));
      const bad = spyOn(alert, 'toastrError');
      await remove(true);
      expect(component.formLanguage.length).toBe(2);
      expect(bad).toHaveBeenCalledWith('Language not found!');
      expect(component.isDeleting).toBeFalse();
    });
  });
});
