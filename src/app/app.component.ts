import { LanguageService } from './services/language.service';
import { PublicTranslatorService } from './services/public-translator.service';
import { Component, OnInit } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { CookieService } from 'ngx-cookie-service';
import { MatDialog } from '@angular/material/dialog';
import { trigger, style, animate, transition } from '@angular/animations';
import { interval, Subscription } from 'rxjs';
import { ChatPopupComponent } from './ComponentUI/messages/chat-popup/chat-popup.component';
import { ChatWebsitePopUPComponent } from './ComponentUI/messages/chat-website-pop-up/chat-website-pop-up.component';
import { AuthService } from './services/auth.service';
import { EchoService } from './services/echo.service';
import { SigInService } from './services/signIn/sig-in.service';
import { NavThemeService } from './services/nav-theme.service';
import { AppearanceService } from './services/appearance.service';
import { SubscriptionService } from './services/AccountPlan/subscription.service';
import { FeatureService } from './services/AccountPlan/feature.service';
import { UpgradeRequiredComponent } from './ComponentSharedUI/account-type-plan/upgrade-required/upgrade-required.component';
import { Router } from '@angular/router';
import { SharedRoutinesService } from './services/Function/shared-routines.service';
import { InactivityService } from './services/inactivity.service';
import { clearSessionAfterLogout } from 'src/app/services/Global/session-storage';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  animations: [
    trigger('fadeInUp', [
      transition(':enter', [
        style({
          opacity: 0,
          transform: 'translateY(20px)'
        }),
        animate(
          '0.5s ease-out',
          style({
            opacity: 1,
            transform: 'translateY(0)'
          })
        )
      ])
    ])
  ]
})
export class AppComponent implements OnInit {

  is_online = false;
  showChatButton = true;
  showWebsiteChat = true;

  userId: number | null = null;
  notificationCounts = 0;
  private upgradeDialogTimer?: Subscription

  constructor(
    private translate: TranslateService, public sharedService: SharedRoutinesService,
    private cookieService: CookieService,
    private authService: AuthService,
    private echoService: EchoService,
    private navTheme: NavThemeService,       // applies the user's navigation bar colour everywhere
    private appearance: AppearanceService,   // applies the user's page colour, font and text size everywhere
    private logoutServices: SigInService,
    private subscriptionService: SubscriptionService,
    private featureService: FeatureService,
    public dialog: MatDialog,
    private router: Router,
    private languages: LanguageService,
    private publicTranslator: PublicTranslatorService,
    private inactivity: InactivityService
  ) {

    this.appearance.init();
    this.languages.init();
    this.publicTranslator.start();
    this.inactivity.start();   // 30 minutes without activity logs out, for every role
  }
  ngOnInit(): void {

    this.cookieService.set('myCookie', 'cookieValue', {
      expires: 7,
      path: '/'
    });

    this.is_online = sessionStorage.getItem('is_online') === 'true';

    this.showChatButton = this.is_online;
    this.showWebsiteChat = localStorage.getItem('chatmessages') === 'true';

    if (this.is_online) {
      this.loadUserID();

      // Delay slightly so the token/session is ready
      setTimeout(() => {
        this.loadFeatures();
      }, 300);
    }

    this.echoService.notificationCount$
      .subscribe(count => {
        this.notificationCounts = count;
      });
  }
  /** the public pages without their own header get the pickers in a corner (landing, sign-in and sign-up have the header's) */
  get showPublicPickers(): boolean {
    const url = this.router.url || '';
    return this.router.navigated && this.publicTranslator.isPublic(url) && !/^\/($|[?#]|homepage|(signin|signup|register)(\/|\?|#|$))/.test(url);
  }

  /** /signup and /register (the same sign-up page) */
  get onSignUpPage(): boolean {
    return /^\/(signup|register)(\/|\?|#|$)/.test(this.router.url || '');
  }

  private stopUpgradePopup(): void {
    if (this.upgradeDialogTimer) {
      this.upgradeDialogTimer.unsubscribe();
      this.upgradeDialogTimer = undefined;
    }

  }

  private startUpgradePopup(): void {

    // Already started
    if (this.upgradeDialogTimer) {
      return;
    }

    this.upgradeDialogTimer = interval(3000).subscribe(() => {

      const role = this.sharedService.getRole();

      // Don't redirect these roles
      if (
        role === 'DEF-ADMIN' ||
        role === 'DEF-MASTERADMIN' ||
        role === 'DEF-CLIENT'
      ) {
        this.stopUpgradePopup();
        return;
      }

      const subscriptionRoute = `/${role}/subscription`;

      // Already on subscription page
      if (this.router.url === subscriptionRoute) {
        return;
      }

      this.router.navigateByUrl(subscriptionRoute);

    });

  }

  loadFeatures(): void {
    // one central answer for job seekers and recruiters (the service never limits anyone else and refreshes itself)
    this.stopUpgradePopup();      // never force the subscription page; plan-limited actions ask to upgrade when used
    this.featureService.refresh();
  }

  loadUserID(): void {
    this.authService.getData().subscribe({
      next: (res: any) => {
        this.userId = res.id;
        if (this.userId) {
          sessionStorage.setItem(
            'userId',
            this.userId.toString()
          );
        }
      },
      error: err => console.error(err)
    });
  }

  onLogout(): void {
    this.logoutServices.logout().subscribe({
      next: () => {
        clearSessionAfterLogout(); // keeps the "intro seen" flag: no Earth intro after logout
        const remembered = localStorage.getItem('nexsuz_remembered_email'); // "Remember me" email survives logout
        localStorage.clear();
        if (remembered) localStorage.setItem('nexsuz_remembered_email', remembered);
        localStorage.setItem(
          'showWebsiteChat',
          'false'
        );
        window.location.href = '/homepage';
      },
      error: err => console.error(err)
    });
  }

  switchLanguage(language: string): void {
    this.translate.use(language);
  }

  openChat1(): void {

    this.dialog.open(ChatWebsitePopUPComponent, {
      width: '450px',
      position: {
        bottom: '20px',
        right: '20px'
      },
      panelClass: 'custom-chat-popup'
    });

  }

  openChat(): void {

    this.dialog.open(ChatPopupComponent, {
      width: '400px',
      position: {
        bottom: '20px',
        right: '5px'
      },
      panelClass: 'custom-chat-popup'
    });

  }

  closeChat(): void {

    this.showChatButton = true;
    localStorage.setItem('showChatButton', 'true');

  }

}