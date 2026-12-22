import { Component, ElementRef, EventEmitter, Output, ViewChild } from '@angular/core';
import { FormControl } from '@angular/forms';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { BehaviorSubject, combineLatest, map, startWith } from 'rxjs';
import { MatAutocompleteSelectedEvent, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatChipInputEvent } from '@angular/material/chips';
import { ProfessionalService } from 'src/app/services/SharedServices/professional.service';
import { NotificationsService } from 'src/app/services/Global/notifications.service';
import { CurriculumVitaeService } from 'src/app/services/CV/curriculum-vitae.service';

@Component({
  selector: 'app-add-language-ui',
  templateUrl: './add-language-ui.component.html',
  styleUrls: ['./add-language-ui.component.css']
})
export class AddLanguageUIComponent {
  constructor(private dataService: ProfessionalService,
    private alert: NotificationsService, private languageService: CurriculumVitaeService
  ) {

  }
  @ViewChild('languageInput') languageInput?: ElementRef<HTMLInputElement>;
  @ViewChild(MatAutocompleteTrigger) autocompleteTrigger?: MatAutocompleteTrigger;

  separatorKeysCodes: number[] = [ENTER, COMMA];
  languageCtrl = new FormControl('');
  languages: string[] = [];
  allLanguages: string[] = [
    'Afrikaans',
    'Albanian',
    'Amharic',
    'Arabic',
    'Armenian',
    'Azerbaijani',
    'Basque',
    'Belarusian',
    'Bengali',
    'Bosnian',
    'Bulgarian',
    'Burmese',
    'Catalan',
    'Chinese',
    'Croatian',
    'Czech',
    'Danish',
    'Dutch',
    'English',
    'Esperanto',
    'Estonian',
    'Filipino',
    'Finnish',
    'French',
    'Georgian',
    'German',
    'Greek',
    'Gujarati',
    'Haitian Creole',
    'Hausa',
    'Hebrew',
    'Hindi',
    'Hungarian',
    'Icelandic',
    'Igbo',
    'Indonesian',
    'Irish',
    'Italian',
    'Japanese',
    'Javanese',
    'Kannada',
    'Kazakh',
    'Khmer',
    'Korean',
    'Kurdish',
    'Kyrgyz',
    'Lao',
    'Latvian',
    'Lithuanian',
    'Macedonian',
    'Malay',
    'Malayalam',
    'Maltese',
    'Maori',
    'Marathi',
    'Mongolian',
    'Nepali',
    'Norwegian',
    'Pashto',
    'Persian',
    'Polish',
    'Portuguese',
    'Punjabi',
    'Romanian',
    'Russian',
    'Serbian',
    'Sinhalese',
    'Slovak',
    'Slovenian',
    'Somali',
    'Spanish',
    'Swahili',
    'Swedish',
    'Tagalog',
    'Tamil',
    'Telugu',
    'Thai',
    'Turkish',
    'Ukrainian',
    'Urdu',
    'Uzbek',
    'Vietnamese',
    'Welsh',
    'Xhosa',
    'Yiddish',
    'Yoruba',
    'Zulu'
  ];



  @Output() saveData = new EventEmitter<string[]>(); // Output event for Save button

  /** emits when the chips change, so the suggestions follow what is already selected */
  private selectionChanged = new BehaviorSubject<void>(undefined);

  // suggestions: languages matching the search text, minus the ones already selected
  filteredLanguages = combineLatest([
    this.languageCtrl.valueChanges.pipe(startWith(null)),
    this.selectionChanged
  ]).pipe(
    map(([language]) => this._filter(typeof language === 'string' ? language : ''))
  );

  add(event: MatChipInputEvent): void {
    // Enter on a highlighted suggestion: selected() adds that language, so the typed text ("Alb") is not added too
    if (this.autocompleteTrigger?.panelOpen && this.autocompleteTrigger.activeOption) {
      return;
    }

    this.addLanguage(event.value);

    // Clear the input value
    event.chipInput!.clear();
    this.languageCtrl.setValue(null);
  }

  remove(language: string): void {
    const index = this.languages.indexOf(language);

    if (index >= 0) {
      this.languages.splice(index, 1);
      this.selectionChanged.next();   // the removed language is offered again
    }
  }

  selected(event: MatAutocompleteSelectedEvent): void {
    this.addLanguage(event.option.viewValue);
    // clear the search text in the input itself (the form control alone does not), so the next language can be typed
    if (this.languageInput) { this.languageInput.nativeElement.value = ''; }
    this.languageCtrl.setValue(null);  }

  /** Adds a language once (ignoring case), spelled as in the list when it is one of the known languages. */
  private addLanguage(raw: string | null | undefined): void {
    const value = (raw || '').trim();
    if (!value) { return; }
    const known = this.allLanguages.find(l => l.toLowerCase() === value.toLowerCase()) || value;
    if (!this.languages.some(l => l.toLowerCase() === known.toLowerCase())) {
      this.languages.push(known);
      this.selectionChanged.next();
    }
  }

  save(): void {
    const languages = this.languages.map(language => ({ language }));
    this.languageService.saveLanguages(languages).subscribe({
      next: (res) => {
        this.alert.toastrSuccess(res.message);
        this.resetForm(); // ✅ Move reset after success
        //console.log('✅ Saved languages:', res);
      },
      error: (err) => {
      }
    });
  }
  resetForm(): void {
    this.languages = [];  // Clear selected skills
    this.selectionChanged.next();
    this.languageCtrl.setValue('');  // Clear the input field
  }
  private _filter(value: string): string[] {
    const filterValue = value.toLowerCase();
    const chosen = new Set(this.languages.map(l => l.toLowerCase()));
    return this.allLanguages.filter(language =>
      !chosen.has(language.toLowerCase()) && language.toLowerCase().includes(filterValue));
  }
}
