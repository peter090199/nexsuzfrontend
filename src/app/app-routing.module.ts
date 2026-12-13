import { UserDashboardComponent } from './ComponentUI/dashboard/user-dashboard/user-dashboard.component';
import { MyApplicationsComponent } from './ComponentUI/jobs/my-applications/my-applications.component';
import { TranslationPlansComponent } from './ComponentUI/system/translation-plans/translation-plans.component';
import { NgModule } from '@angular/core';
import { RouterModule, Routes, UrlSegment } from '@angular/router';

/** /p/{uuid} is a post (a UUID); any other /p/{code} stays the public profile address */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function postUuidMatcher(url: UrlSegment[]) {
  return url.length === 2 && url[0].path === 'p' && UUID.test(url[1].path)
    ? { consumed: url, posParams: { uuid: url[1] } }
    : null;
}
import { LanguageSetupComponent } from './ComponentUI/system/language-setup/language-setup.component';
import { PublicProfileComponent } from './ComponentSharedUI/Profile/public-profile/public-profile.component';
import { UserhomepageComponent } from './Users/userhomepage/userhomepage.component';
import { SignInUIComponent } from './SignIn/sign-in-ui/sign-in-ui.component';
import { SignUpUIComponent } from './SignUp/sign-up-ui/sign-up-ui.component';
import { AuthGuard } from './AuthGuard/auth.guard';
import { PageNotFoundComponentComponent } from './PageError/page-not-found-component/page-not-found-component.component';
import { TopNavigationComponent } from './Navigation/top-navigation/top-navigation.component';
import { SecurityRolesComponent } from './ComponentUI/system/security-roles/security-roles.component';
import { UsersComponent } from './ComponentUI/system/users/users.component';
import { MenuComponent } from './ComponentUI/system/menu/menu.component';
import { RoleComponent } from './ComponentUI/system/role/role.component';
import { HomeUIComponent } from './ComponentUI/home/home-ui/home-ui.component';
import { ProtectedComponent } from './TermsModal/protected/protected.component';
import { MessagesComponent } from './ComponentUI/messages/messages.component';
import { ForgotPasswordUIComponent } from './ComponentSharedUI/forgot-password-ui/forgot-password-ui.component';
import { ResetPasswordUIComponent } from './ComponentSharedUI/reset-password-ui/reset-password-ui.component';
import { ClientUIComponent } from './SignUp/client-ui/client-ui.component';
import { ActivationUIComponent } from './ComponentSharedUI/Activation/activation-ui/activation-ui.component';
import { LayoutComponent } from './layout/layout.component';
import { CurriculumVitaeUIComponent } from './ComponentSharedUI/Individual/curriculum-vitae-ui/curriculum-vitae-ui.component';
import { ProfileUIComponent } from './ComponentSharedUI/Profile/profile-ui/profile-ui.component';
import { CvSetupGuard } from './AuthGuard/cv-setup.guard';
import { FeatureGuard } from './AuthGuard/feature.guard';
import { FEATURE } from './services/AccountPlan/feature-access.map';
import { UserCVComponent } from './ComponentSharedUI/Individual/user-cv/user-cv.component';
import { UploadProfileComponent } from './ComponentSharedUI/Individual/upload-profile/upload-profile.component';
import { PrintCVComponent } from './ComponentSharedUI/Individual/print-cv/print-cv.component';
import { PrintReceiptComponent } from './print-layout/print-receipt/print-receipt.component';
import { PrintReceiptsComponent } from './print-layout/print-receipts/print-receipts.component';
import { PrintComponent } from './print-layout/print/print.component';
import { UserListComponent } from './ComponentUI/search/user-list/user-list.component';
import { NetworkingComponent } from './ComponentUI/networking/networking.component';
import { ChatUIComponent } from './chat-ui/chat-ui.component';
import { SettingsComponent } from './ComponentUI/profile/settings/settings.component';
import { JobPostingComponent } from './ComponentUI/job-posting/job-posting.component';
// JobsComponent (DEF-USERS/jobs) is no longer routed: see the redirect to search?type=jobs
import { JobsProfileComponent } from './ComponentUI/jobs-profile/jobs-profile.component';
import { PostingJobComponent } from './ComponentSharedUI/posting-job/posting-job.component';
import { CompanyProfileUIComponent } from './ComponentSharedUI/Jobs/company-profile-ui/company-profile-ui.component';
import { ApplyJobComponent } from './ComponentSharedUI/Jobs/apply-job/apply-job.component';
import { ListAppliedJobsComponent } from './ComponentUI/jobs/list-applied-jobs/list-applied-jobs.component';
import { ClientDashboardComponent } from './ComponentUI/dashboard/client-dashboard/client-dashboard.component';
import { AdminDashboardComponent } from './ComponentUI/dashboard/admin-dashboard/admin-dashboard.component';
import { SideBarPanelComponent } from './Navigation/Client/side-bar-panel/side-bar-panel.component';
import { RoleGuard } from './AuthGuard/role.guard';
import { CandidatesComponent } from './ComponentUI/Client/candidates/candidates.component';
import { InterviewsComponent } from './ComponentUI/Client/interviews/interviews.component';
import { AccountManagementComponent } from './ComponentUI/account-management/account-management.component';
import { SubscriptionPlansComponent } from './ComponentUI/SubscriptionManagement/subscription-plans/subscription-plans.component';
import { FeatureManagementComponent } from './ComponentUI/SubscriptionManagement/feature-management/feature-management.component';
import { PlanFeatureAssignmentComponent } from './ComponentUI/SubscriptionManagement/plan-feature-assignment/plan-feature-assignment.component';
import { UserSubscriptionMonitoringComponent } from './ComponentUI/SubscriptionManagement/user-subscription-monitoring/user-subscription-monitoring.component';
import { PaymentGatewayComponent } from './ComponentUI/SubscriptionManagement/payment-gateway/payment-gateway.component';
import { SubscriptionReportsComponent } from './ComponentUI/SubscriptionManagement/subscription-reports/subscription-reports.component';
import { EmailConfigComponent } from './ComponentUI/EmailConfig/email-config.component';
import { ContactInquiriesComponent } from './ComponentUI/ContactInquiries/contact-inquiries.component';
import { BusinessInfoComponent } from './ComponentUI/BusinessInfo/business-info.component';
import { DatabaseAdminComponent } from './ComponentUI/DatabaseAdmin/database-admin.component';
import { UserPlanComponent } from './ComponentUI/AccountManagement/user-plan/user-plan.component';
import { CategoryPlanComponent } from './ComponentUI/AccountManagement/category-plan/category-plan.component';
import { ClientPlanComponent } from './ComponentUI/AccountManagement/client-plan/client-plan.component';
import { FeaturesPlanListComponent } from './ComponentUI/AccountManagement/features-plan-list/features-plan-list.component';
import { CheckOutUIComponent } from './ComponentUI/AccountManagement/user-plan/check-out-ui/check-out-ui.component';
import { UpgradeRequiredComponent } from './ComponentSharedUI/account-type-plan/upgrade-required/upgrade-required.component';
import { LandingComponent } from './Navigation/landing/landing.component';
import { TopheaderComponent } from './Users/userhomepage/topheader/topheader.component';
import { JobCandidatesComponent } from './ComponentUI/Client/job-candidates/job-candidates.component';
import { ReportsComponent } from './ComponentUI/Client/reports/reports.component';
import { JobsectionComponent } from './Navigation/hero/jobsection/jobsection.component';
import { PublicJobDetailsComponent } from './ComponentSharedUI/Jobs/public-job-details/public-job-details.component';
import { PostPageComponent } from './ComponentUI/Feeds/post-page/post-page.component';
import { PublicJobApplyComponent } from './ComponentSharedUI/Jobs/public-job-apply/public-job-apply.component';
import { PublicRecruiterComponent } from './ComponentSharedUI/Jobs/public-recruiter/public-recruiter.component';

export const routes: Routes = [
  // Public routes
  // No '' -> '/' redirect: it pointed at itself and, being an absolute redirect, dropped the #section of links such as
  // /#jobs-section ("Find jobs" on public job pages). The landing page below already answers the empty path.
  // { path: 'homepage', component: UserhomepageComponent },
  { path: '', component: LandingComponent, pathMatch: 'full' },
  // old home address: logout, expired sessions and the 404 page still send people here, so it opens the landing page
  // (with its Earth intro) instead of "page not found"
  { path: 'homepage', redirectTo: '', pathMatch: 'full' },
  { path: 'signup', component: SignUpUIComponent },
  // same sign-up page; ?role=individual|company picks the account type, ?redirect=/path comes back after sign-in
  { path: 'register', component: SignUpUIComponent },
  // public job board: anyone can read a job; "Apply now" goes through jobs/:slug/apply, which decides what happens next
  { path: 'jobs/:slug', component: PublicJobDetailsComponent },
  { path: 'jobs/:slug/apply', component: PublicJobApplyComponent },
  // one feed post's permanent page (shared links, Copy link, notifications): public posts open signed out, the rest after sign-in
  // the permanent public address of a post (shared links); opens without signing in, public posts only for visitors
  { matcher: postUuidMatcher, component: PostPageComponent },
  // the earlier address of the same page: old links and notifications keep working
  { path: 'posts/:uuid', redirectTo: 'p/:uuid', pathMatch: 'full' },
  // public company page of a recruiter with open jobs (opaque key, business information only)
  { path: 'companies/:key', component: PublicRecruiterComponent },
  { path: 'clientsignup', component: ClientUIComponent },
  { path: 'signin', component: SignInUIComponent },
  { path: 'signin/:email', component: SignInUIComponent },
  { path: 'forgetpassword', component: ForgotPasswordUIComponent },
  { path: 'reset-password/:email/:token', component: ResetPasswordUIComponent },
  { path: 'activation/:email', component: ActivationUIComponent },
  { path: 'layout', component: LayoutComponent },
  { path: 'curriculum-vitae', component: CurriculumVitaeUIComponent, canActivate: [AuthGuard, RoleGuard, FeatureGuard], data: { roles: ['DEF-USERS'], feature: FEATURE.CREATE_RESUME } },

  { path: 'upload-cv', component: UploadProfileComponent, canActivate: [AuthGuard, RoleGuard, FeatureGuard], data: { roles: ['DEF-USERS'], feature: FEATURE.CREATE_RESUME } },
  { path: 'print-cv', component: PrintCVComponent, canActivate: [AuthGuard] },
  // public: the "Share profile" address; the API decides what a logged-out visitor may see
  { path: 'p/:code', component: PublicProfileComponent },
  // public: a shared CV link. No guard on purpose; the API checks the signature
  { path: 'cv/:code/:signature', component: PrintCVComponent },
  { path: 'socket', component: ChatUIComponent },


  {
    path: 'DEF-USERS',
    component: SideBarPanelComponent,
    canActivate: [AuthGuard, RoleGuard],
    // job seekers must finish their CV first: until then every page here redirects to /DEF-USERS/user-cv
    canActivateChild: [CvSetupGuard],
    data: { roles: ['DEF-USERS'] },
    children: [
      { path: 'profile/:code', component: ProfileUIComponent },
      { path: 'client_profile/:code', component: CompanyProfileUIComponent },
      { path: 'profile', component: ProfileUIComponent },
      { path: 'home', component: HomeUIComponent },
      { path: 'message', component: MessagesComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.MESSAGING_ACCESS } },
      { path: 'network', component: NetworkingComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.NETWORK_FEED } },
      { path: 'settings', component: SettingsComponent },
      { path: 'search', component: JobsectionComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.SEARCH_ACCESS } },
      // { path: 'search', component: UserListComponent },
      { path: 'user-cv', component: UserCVComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.CREATE_RESUME } },
      // the old Jobs page was removed: old links and bookmarks open the job search (Jobs tab) instead
      { path: 'jobs', redirectTo: 'search?type=jobs', pathMatch: 'full' },
      { path: 'recommended-jobs/:transNo', component: JobsProfileComponent },
      { path: 'apply-job/:transNo', component: ApplyJobComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.APPLY_JOBS } },
      { path: 'applied-jobs', component: ListAppliedJobsComponent },
      { path: 'my-applications', component: MyApplicationsComponent },
      { path: 'dashboard', component: UserDashboardComponent },
      { path: 'checkout/:planId', component: CheckOutUIComponent },
      { path: 'subscription', component: UpgradeRequiredComponent },
    ]
  },

  {
    path: 'DEF-CLIENT',
    component: SideBarPanelComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['DEF-CLIENT'] },
    children: [
      // recruiters have their own dashboard; the admin dashboard is for DEF-ADMIN / DEF-MASTERADMIN
      { path: 'admin-dashboard', redirectTo: 'client-dashboard', pathMatch: 'full' },
      { path: 'client-dashboard', component: ClientDashboardComponent },
      { path: 'home', component: HomeUIComponent },
      { path: 'vacancies', component: JobPostingComponent },
      { path: 'vacancies/:transNo/candidates', component: JobCandidatesComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.JOB_APPLICANTS } },
      { path: 'posting-job', component: PostingJobComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.JOB_POSTING } },
      { path: 'message', component: MessagesComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.MESSAGING_ACCESS } },
      { path: 'settings', component: SettingsComponent },
      { path: 'network', component: NetworkingComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.NETWORK_FEED } },
      { path: 'candidates', component: JobCandidatesComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.JOB_APPLICANTS } },
      { path: 'reports', component: ReportsComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.JOB_APPLICANTS } },
      { path: 'interviews', component: InterviewsComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.JOB_APPLICANTS } },
      // recruiter plans (pricing page → Recruiters tab)
      { path: 'checkout/:planId', component: CheckOutUIComponent },
      { path: 'search', component: JobsectionComponent, canActivate: [FeatureGuard], data: { feature: FEATURE.SEARCH_ACCESS } },
      { path: 'recommended-jobs/:transNo', component: JobsProfileComponent },
      // ✅ FIXED PROFILE ROUTE
      { path: 'profile/:code', component: ProfileUIComponent },
      { path: 'client_profile/:code', component: CompanyProfileUIComponent },
    ]
  },

  {
    path: 'DEF-ADMIN',
    component: SideBarPanelComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['DEF-ADMIN'] },
    children: [
      { path: 'admin-dashboard', component: AdminDashboardComponent },
      { path: 'search', component: JobsectionComponent },
      { path: 'home', component: HomeUIComponent },
      { path: 'message', component: MessagesComponent },
      { path: 'settings', component: SettingsComponent },
      { path: 'network', component: NetworkingComponent },
      { path: 'user', component: UsersComponent },
      { path: 'client_profile/:code', component: CompanyProfileUIComponent },
      { path: 'profile/:code', component: ProfileUIComponent },
      { path: 'recommended-jobs/:transNo', component: JobsProfileComponent },
      // ACCOUNTPLAN
      { path: 'userplan', component: UserPlanComponent },
      { path: 'clientplan', component: ClientPlanComponent },
      { path: 'plancategory', component: CategoryPlanComponent },
      { path: 'featuresplan', component: FeaturesPlanListComponent },
      // SUBSCRIPTION MANAGEMENT
      { path: 'subscriptionplans', component: SubscriptionPlansComponent },
      { path: 'featuremanagement', component: FeatureManagementComponent },
      { path: 'planfeatureassignment', component: PlanFeatureAssignmentComponent },
      { path: 'usersubscriptionmonitoring', component: UserSubscriptionMonitoringComponent },
      { path: 'paymentgateway', component: PaymentGatewayComponent },
      { path: 'subscriptionreports', component: SubscriptionReportsComponent },
      { path: 'translationplans', component: TranslationPlansComponent },
      // NEXSUZ INFORMATION (one shared business record; the API enforces the assigned permission)
      { path: 'nexsuzinfo', component: BusinessInfoComponent },
      // CONTACT INQUIRIES (visitor messages and email replies; the API enforces the assigned permission)
      { path: 'contactinquiries', component: ContactInquiriesComponent },
      { path: 'reports', component: ReportsComponent },
    ]
  },

  {
    path: 'DEF-MASTERADMIN',
    component: SideBarPanelComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['DEF-MASTERADMIN'] },
    children: [

      /* DASHBOARD */
      { path: 'admin-dashboard', component: AdminDashboardComponent },
      { path: 'client-dashboard', component: ClientDashboardComponent },
      /* CORE */
      { path: 'home', component: HomeUIComponent },
      { path: 'message', component: MessagesComponent },
      { path: 'network', component: NetworkingComponent },
      { path: 'settings', component: SettingsComponent },
      { path: 'vacancies', component: JobPostingComponent },
      { path: 'vacancies/:transNo/candidates', component: JobCandidatesComponent },
      { path: 'posting-job', component: PostingJobComponent },

      /* ✅ FIXED PROFILE ROUTE */
      { path: 'profile/:code', component: ProfileUIComponent },
      { path: 'client_profile/:code', component: CompanyProfileUIComponent },

      /* ADMIN */
      // { path: 'search', component: UserListComponent },
      { path: 'search', component: JobsectionComponent },
      { path: 'security', component: SecurityRolesComponent },
      // countries, languages and translations
      { path: 'languagesetup', component: LanguageSetupComponent },
      { path: 'user', component: UsersComponent },
      { path: 'menu', component: MenuComponent },
      { path: 'role', component: RoleComponent },
      /* JOBS */
      { path: 'recommended-jobs/:transNo', component: JobsProfileComponent },
      { path: 'apply-job/:transNo', component: ApplyJobComponent },
      { path: 'applied-jobs', component: ListAppliedJobsComponent },
      { path: 'candidates', component: JobCandidatesComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'interviews', component: InterviewsComponent },

      // DATABASE (backup, server, storage, operations)
      { path: 'database', component: DatabaseAdminComponent },
      // EMAIL CONFIG (dynamic SMTP)
      { path: 'emailconfig', component: EmailConfigComponent },
      // NEXSUZ INFORMATION (one shared business record)
      { path: 'nexsuzinfo', component: BusinessInfoComponent },
      // CONTACT INQUIRIES (visitor messages and email replies; the API enforces the assigned permission)
      { path: 'contactinquiries', component: ContactInquiriesComponent },

      // SUBSCRIPTION MANAGEMENT
      { path: 'subscriptionplans', component: SubscriptionPlansComponent },
      { path: 'featuremanagement', component: FeatureManagementComponent },
      { path: 'planfeatureassignment', component: PlanFeatureAssignmentComponent },
      { path: 'usersubscriptionmonitoring', component: UserSubscriptionMonitoringComponent },
      { path: 'paymentgateway', component: PaymentGatewayComponent },
      { path: 'subscriptionreports', component: SubscriptionReportsComponent },
      { path: 'translationplans', component: TranslationPlansComponent },

      // ACCOUNTPLAN
      { path: 'featuresplan', component: FeaturesPlanListComponent },
      { path: 'userplan', component: UserPlanComponent },
      { path: 'clientplan', component: ClientPlanComponent },
      { path: 'plancategory', component: CategoryPlanComponent },

    ]
  },


  {
    path: 'print', component: PrintComponent,
    children: [
      {
        path: 'printreceipts', component: PrintReceiptsComponent
      },
      {
        path: 'printreceipt', component: PrintReceiptComponent
      },
      {
        path: 'printcv', component: PrintCVComponent
      },
    ]
  },

  // Wildcard route for 404 handling
  { path: '**', component: PageNotFoundComponentComponent }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      onSameUrlNavigation: 'reload'
    })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }



// import { NgModule, APP_INITIALIZER } from '@angular/core';
// import { RouterModule, Router, Routes, Route } from '@angular/router';
// import { AuthGuard } from './AuthGuard/auth.guard';
// import { PageNotFoundComponentComponent } from './PageError/page-not-found-component/page-not-found-component.component';
// import { NavigationService, NavRoute } from './navigation.service';
// import { firstValueFrom } from 'rxjs';
// import { ActivationUIComponent } from './ComponentSharedUI/Activation/activation-ui/activation-ui.component';
// import { CurriculumVitaeUIComponent } from './ComponentSharedUI/Individual/curriculum-vitae-ui/curriculum-vitae-ui.component';
// import { PrintCVComponent } from './ComponentSharedUI/Individual/print-cv/print-cv.component';
// import { UploadProfileComponent } from './ComponentSharedUI/Individual/upload-profile/upload-profile.component';
// import { UserCVComponent } from './ComponentSharedUI/Individual/user-cv/user-cv.component';
// import { ForgotPasswordUIComponent } from './ComponentSharedUI/forgot-password-ui/forgot-password-ui.component';
// import { ResetPasswordUIComponent } from './ComponentSharedUI/reset-password-ui/reset-password-ui.component';
// import { SignInUIComponent } from './SignIn/sign-in-ui/sign-in-ui.component';
// import { ClientUIComponent } from './SignUp/client-ui/client-ui.component';
// import { SignUpUIComponent } from './SignUp/sign-up-ui/sign-up-ui.component';
// import { UserhomepageComponent } from './Users/userhomepage/userhomepage.component';
// import { ChatUIComponent } from './chat-ui/chat-ui.component';
// import { LayoutComponent } from './layout/layout.component';
// import { TopNavigationComponent } from './Navigation/top-navigation/top-navigation.component';
// // Static public routes
// const staticRoutes: Routes = [
//   { path: '', redirectTo: '/homepage', pathMatch: 'full' }, // Default redirect
//   { path: 'homepage', component: UserhomepageComponent },
//   { path: 'signUpUI', component: SignUpUIComponent },
//   { path: 'clientsignup', component: ClientUIComponent },
//   { path: 'signInUI', component: SignInUIComponent },
//   { path: 'signInUI/:email', component: SignInUIComponent },
//   { path: 'forgetpassword', component: ForgotPasswordUIComponent },
//   { path: 'reset-password/:email/:token', component: ResetPasswordUIComponent },
//   { path: 'activation/:email', component: ActivationUIComponent },
//   { path: 'layout', component: LayoutComponent },
//   { path: 'curriculum-vitae', component: CurriculumVitaeUIComponent, canActivate: [AuthGuard] },
//   { path: 'user-cv', component: UserCVComponent },
//   { path: 'upload-cv', component: UploadProfileComponent, canActivate: [AuthGuard] },
//   { path: 'print-cv', component: PrintCVComponent, canActivate: [AuthGuard] },
//   { path: 'socket', component: ChatUIComponent },

// ];

// // Nested TopNavigation and print routes
// const nestedRoutes: Routes = [
//   {
//     path: '',
//     canActivate: [AuthGuard],
//     children: [
//       { path: 'profile/:code', loadChildren: () => import('./ComponentSharedUI/Profile/profile-ui/profile-ui.component').then(m => m.ProfileUIComponent) },
//       { path: 'profile', loadChildren: () => import('./ComponentSharedUI/Profile/profile-ui/profile-ui.component').then(m => m.ProfileUIComponent) },
//       { path: 'home', loadChildren: () => import('./ComponentUI/home/home-ui/home-ui.component').then(m => m.HomeUIComponent) },
//       { path: 'message', loadChildren: () => import('./ComponentUI/messages/messages.component').then(m => m.MessagesComponent) },
//       { path: 'network', loadChildren: () => import('./ComponentUI/networking/networking.component').then(m => m.NetworkingComponent) },
//       { path: 'settings', loadChildren: () => import('./ComponentUI/profile/settings/settings.component').then(m => m.SettingsComponent) },
//       { path: 'search', loadChildren: () => import('./ComponentUI/search/user-list/user-list.component').then(m => m.UserListComponent) },
//       { path: 'security', loadChildren: () => import('./ComponentUI/system/security-roles/security-roles.component').then(m => m.SecurityRolesComponent) },
//       { path: 'user', loadChildren: () => import('./ComponentUI/system/users/users.component').then(m => m.UsersComponent) },
//       { path: 'menu', loadChildren: () => import('./ComponentUI/system/menu/menu.component').then(m => m.MenuComponent) },
//       { path: 'role', loadChildren: () => import('./ComponentUI/system/role/role.component').then(m => m.RoleComponent) },
//       { path: 'job_posting', loadChildren: () => import('./ComponentUI/job-posting/job-posting.component').then(m => m.JobPostingComponent) },
//       { path: 'jobs', loadChildren: () => import('./ComponentUI/jobs/jobs.component').then(m => m.JobsComponent) },
//       { path: 'recommended-jobs/:transNo', loadChildren: () => import('./ComponentUI/jobs-profile/jobs-profile.component').then(m => m.JobsProfileComponent) },
//       { path: 'posting-job', loadChildren: () => import('./ComponentSharedUI/posting-job/posting-job.component').then(m => m.PostingJobComponent) },
//       { path: 'company_profile/:code', loadChildren: () => import('./ComponentSharedUI/Jobs/company-profile-ui/company-profile-ui.component').then(m => m.CompanyProfileUIComponent) },
//       { path: 'apply-job/:transNo', loadChildren: () => import('./ComponentSharedUI/Jobs/apply-job/apply-job.component').then(m => m.ApplyJobComponent) },
//       { path: 'applied-jobs', loadChildren: () => import('./ComponentUI/jobs/list-applied-jobs/list-applied-jobs.component').then(m => m.ListAppliedJobsComponent) }
//     ]
//   },
//   {
//     path: 'print',
//     loadChildren: () => import('./print-layout/print/print.component').then(m => m.PrintComponent),
//     children: [
//       { path: 'printreceipts', loadChildren: () => import('./print-layout/print-receipts/print-receipts.component').then(m => m.PrintReceiptsComponent) },
//       { path: 'printreceipt', loadChildren: () => import('./print-layout/print-receipt/print-receipt.component').then(m => m.PrintReceiptComponent) },
//       { path: 'printcv', loadChildren: () => import('./ComponentSharedUI/Individual/print-cv/print-cv.component').then(m => m.PrintCVComponent) }
//     ]
//   },
//   { path: '**', component: PageNotFoundComponentComponent }
// ];

// // APP_INITIALIZER for dynamic routes from API
// export function initializeRoutes(navService: NavigationService, router: Router) {
//   return async () => {
//     try {
//       const routesFromApi: NavRoute[] = await firstValueFrom(navService.getNavigation()) || [];
//       const dynamicRoutes: Routes = routesFromApi.map(route => mapRoute(route));

//       const finalRoutes: Routes = [
//         ...staticRoutes,
//         ...nestedRoutes,
//         ...dynamicRoutes
//       ];

//       router.resetConfig(finalRoutes);
//       console.log('Routes initialized:', finalRoutes);
//     } catch (error) {
//       console.error('Failed to load dynamic routes', error);
//     }
//   };
// }


// // Map NavRoute to Angular Route
// function mapRoute(route: NavRoute): Route {
//   return {
//     path: route.path,
//     children: route.children ? route.children.map(child => mapRoute(child)) : undefined
//     // no canActivate here
//   };
// }


// @NgModule({
//   imports: [
//     RouterModule.forRoot(staticRoutes, { onSameUrlNavigation: 'reload' })
//   ],
//   exports: [RouterModule],
//   providers: [
//     {
//       provide: APP_INITIALIZER,
//       useFactory: initializeRoutes,
//       deps: [NavigationService, Router],
//       multi: true
//     }
//   ]
// })
// export class AppRoutingModule {}


