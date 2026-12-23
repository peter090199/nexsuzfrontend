import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { of } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SideBarPanelComponent } from './side-bar-panel.component';

describe('SideBarPanelComponent', () => {
  let component: SideBarPanelComponent;
  let fixture: ComponentFixture<SideBarPanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NexsuzTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [ SideBarPanelComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SideBarPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('uses the landing page colours: teal -> blue gradient, no navy layer on top, white text', () => {
    const el = fixture.nativeElement as HTMLElement;
    const sidebar = el.querySelector('.sidebar') as HTMLElement;
    const css = getComputedStyle(sidebar);
    expect(css.backgroundImage).toContain('rgba(10, 182, 156, 0.95)');
    expect(css.backgroundImage).toContain('rgba(47, 44, 225, 0.9)');
    expect(css.backgroundImage).not.toContain('rgb(10, 31, 61)');            // the old navy #0a1f3d
    const inner = getComputedStyle(el.querySelector('.sidebar-inner') as HTMLElement);
    expect(inner.backgroundImage).toBe('none');
    expect(inner.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(inner.color).toBe('rgb(255, 255, 255)');
  });
  describe('mobile: the drawer footer can be tapped', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const tabBar = () => el().querySelector('[data-testid="tab-bar"]') as HTMLElement | null;
    const phone = (drawerOpen: boolean) => { component.isMobile = true; component.sidebarOpen = drawerOpen; fixture.detectChanges(); };

    it('the account card (the footer) is in the drawer', () => {
      phone(true);
      const footer = el().querySelector('.sidebar-footer');
      expect(footer).not.toBeNull();
      expect(footer!.querySelector('button.profile-footer-btn')).not.toBeNull();
    });

    it('the bottom tab bar steps out of the way while the drawer is open, so it cannot cover the footer', () => {
      phone(false);
      expect(tabBar()).not.toBeNull();
      expect(tabBar()!.classList.contains('behind-drawer')).toBeFalse();
      expect(tabBar()!.getAttribute('aria-hidden')).toBeNull();

      phone(true);
      expect(tabBar()!.classList.contains('behind-drawer')).toBeTrue();
      expect(tabBar()!.getAttribute('aria-hidden')).toBe('true');

      phone(false);                                                   // closing the drawer brings it back
      expect(tabBar()!.classList.contains('behind-drawer')).toBeFalse();
    });

    it('there is no tab bar at all on a desktop', () => {
      component.isMobile = false; component.sidebarOpen = true; fixture.detectChanges();
      expect(tabBar()).toBeNull();
    });

    it('ships the mobile rules: hidden tab bar, visible-height layout, thumb-sized footer, landscape and narrow phones', () => {
      const css = ((SideBarPanelComponent as any).ɵcmp.styles as string[]).join('\n');
      expect(css).toContain('.tab-bar.behind-drawer');
      expect(css).toContain('pointer-events: none');
      expect(css).toContain('height: 100dvh');
      expect(css).toContain('env(safe-area-inset-bottom');
      expect(css).toContain('min-height: 52px');
      expect(css).toContain('touch-action: manipulation');
      expect(css).toContain('@media (max-width: 960px) and (max-height: 480px)');
      expect(css).toContain('@media (max-width: 359.98px)');
      expect(css).toContain('max-width: 92vw');
    });
  });

  describe('top bar title', () => {
    const at = (url: string) => { spyOnProperty((component as any).router, 'url').and.returnValue(url); component.updatePageTitle(); return component.pageTitle; };
    beforeEach(() => { (component as any).rawMenu = [
      { label: 'Dashboard', route: 'dashboard', submenus: [] }, { label: 'Home', route: 'home', submenus: [] },
      { label: 'My Nexsuz', route: 'network', submenus: [] }, { label: 'Jobs', route: 'recommended-jobs/:transNo', submenus: [] },
      { label: 'System', route: '#', submenus: [{ description: 'Roles', route: 'role' }] },
    ]; });

    const cases: [string, string][] = [['home', 'Home'], ['home?topic=Hiring', 'Home'], ['network', 'My Nexsuz'], ['recommended-jobs/TR-1', 'Jobs'], ['role', 'Roles'],
      ['settings?section=resume', 'Settings'], ['profile/702', 'Profile'], ['user-cv', 'Resume / CV'], ['my-applications', 'My Job Applications'],
      ['applied-jobs', 'Applied jobs'], ['search?type=people', 'Search'], ['search?type=jobs', 'Jobs'], ['search', 'Jobs'], ['dashboard', 'Dashboard']];
    cases.forEach(([url, title]) => it(url + ' is "' + title + '"', () => expect(at('/DEF-USERS/' + url)).toBe(title)));

    it('a page opened by its address gets its title once the menu has loaded', async () => {
      (component as any).rawMenu = [];
      expect(at('/DEF-USERS/network')).toBe('Dashboard');
      spyOn((component as any).navigationService, 'getData').and.returnValue(of([{ description: 'My Nexsuz', route: 'network', sort: 1, submenus: [] }]));
      await component.fetchModules();
      expect(component.pageTitle).toBe('My Nexsuz');
    });
  });

  it('phone tab labels are tall enough for letters like g and y', () => {
    component.isMobile = true; fixture.detectChanges();
    const label = (fixture.nativeElement as HTMLElement).querySelector('.tab-label') as HTMLElement;
    const css = getComputedStyle(label);
    expect(parseFloat(css.lineHeight) / parseFloat(css.fontSize)).toBeGreaterThan(1.3);
  });
});
