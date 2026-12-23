import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ProfileService } from 'src/app/services/Profile/profile.service';
import { ProfileVisibilityComponent } from './profile-visibility.component';

describe('ProfileVisibilityComponent', () => {
  it('each closed box shows an icon and its label once, not the icon name as text', async () => {
    await TestBed.configureTestingModule({ imports: [NexsuzTestingModule], declarations: [ProfileVisibilityComponent] }).compileComponents();
    spyOn(TestBed.inject(ProfileService), 'getPrivacy').and.returnValue(
      of({ data: { profile: 'public', contact: 'connections', experience: 'private', personal: 'public', visitors: false, cv_link: true } }) as any);
    const f = TestBed.createComponent(ProfileVisibilityComponent);
    f.detectChanges(); await f.whenStable(); f.detectChanges();
    const boxes = Array.from(f.nativeElement.querySelectorAll('.mat-select-value')) as HTMLElement[];
    expect(boxes.map(b => b.querySelector('mat-icon')!.textContent)).toEqual(['public', 'group', 'lock', 'public']);
    boxes.forEach(b => b.querySelector('mat-icon')!.remove());
    expect(boxes.map(b => b.textContent!.trim())).toEqual(['Public', 'Connections only', 'Only me', 'Public']);
  });
});
