import { Routes } from '@angular/router';
import { AboutView } from './components/about-view/about-view';
import { AdvisorView } from './components/advisor-view/advisor-view';
import { CalculatorView } from './components/calculator-view/calculator-view';
import { ContactView } from './components/contact-view/contact-view';
import { DispatchView } from './components/dispatch-view/dispatch-view';
import { DriverView } from './components/driver-view/driver-view';
import { GrowerOverviewView } from './components/grower-overview-view/grower-overview-view';
import { GrowerOrchardsView } from './components/grower-orchards-view/grower-orchards-view';
import { GrowerSprayBookingsView } from './components/grower-spray-bookings-view/grower-spray-bookings-view';
import { GrowerTreatmentSummaryView } from './components/grower-treatment-summary-view/grower-treatment-summary-view';
import { HomeView } from './components/home-view/home-view';
import { LoginView } from './components/login-view/login-view';
import { OrchardMapView } from './components/orchard-map-view/orchard-map-view';
import { PortalView } from './components/portal-view/portal-view';
import { RatesView } from './components/rates-view/rates-view';
import { RegisterView } from './components/register-view/register-view';
import { StartupView } from './components/startup-view/startup-view';
import { SubscriptionView } from './components/subscription-view/subscription-view';
import { authGuard, growerGuard, roleGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeView, pathMatch: 'full' },
  { path: 'home', component: HomeView },
  { path: 'about', component: AboutView },
  { path: 'contact', component: ContactView },
  { path: 'rates', component: RatesView },
  { path: 'login', component: LoginView },
  { path: 'register', component: RegisterView },

  { path: 'grower-bookings', component: GrowerOverviewView, canActivate: [growerGuard] },
  { path: 'grower-orchards', component: GrowerOrchardsView, canActivate: [growerGuard] },
  { path: 'grower-spray-bookings', component: GrowerSprayBookingsView, canActivate: [growerGuard] },
  { path: 'grower-treatment-summary', component: GrowerTreatmentSummaryView, canActivate: [growerGuard] },
  { path: 'orchard-map', component: OrchardMapView, canActivate: [growerGuard] },
  { path: 'calculator', component: CalculatorView, canActivate: [growerGuard] },
  { path: 'subscription', component: SubscriptionView, canActivate: [roleGuard('GROWER', 'ADMIN', 'SUPERVISOR')] },

  { path: 'driver-bookings', component: DriverView, canActivate: [roleGuard('DRIVER')] },
  { path: 'driver', component: DriverView, canActivate: [roleGuard('DRIVER', 'ADMIN', 'SUPERVISOR')] },
  { path: 'dispatch', component: DispatchView, canActivate: [roleGuard('ADMIN', 'SUPERVISOR')] },
  { path: 'dispatch-bookings', component: DispatchView, canActivate: [roleGuard('ADMIN', 'SUPERVISOR')] },
  { path: 'admin-growers', component: DispatchView, canActivate: [roleGuard('ADMIN')] },
  { path: 'admin-users', component: DispatchView, canActivate: [roleGuard('ADMIN')] },
  { path: 'admin-roles', component: DispatchView, canActivate: [roleGuard('ADMIN')] },
  { path: 'admin-onboard', component: DispatchView, canActivate: [roleGuard('ADMIN')] },
  { path: 'advisor', component: AdvisorView, canActivate: [roleGuard('ADMIN', 'SUPERVISOR', 'AGRONOMIST')] },
  { path: 'portal', component: PortalView, canActivate: [authGuard] },
  { path: 'startup', component: StartupView, canActivate: [authGuard] },

  { path: '**', redirectTo: '' },
];
