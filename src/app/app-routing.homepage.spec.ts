import { routes } from './app-routing.module';
import { LandingComponent } from './Navigation/landing/landing.component';

describe('routes: old /homepage address', () => {
  it('logout and expired sessions that go to /homepage open the landing page (with the Earth intro), not "page not found"', () => {
    const home = routes.find(r => r.path === 'homepage');
    expect(home).toEqual(jasmine.objectContaining({ redirectTo: '', pathMatch: 'full' }));
    expect(routes.find(r => r.path === '')?.component).toBe(LandingComponent);
    expect(routes.indexOf(home!)).toBeLessThan(routes.findIndex(r => r.path === '**'));
  });
});
