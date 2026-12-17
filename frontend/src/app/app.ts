import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Header } from './components/header/header';
import { HomeView } from './components/home-view/home-view';
import { AboutView } from './components/about-view/about-view';
import { ContactView } from './components/contact-view/contact-view';
import { RegisterView } from './components/register-view/register-view';
import { LoginView } from './components/login-view/login-view';
import { GrowerBookingsView } from './components/grower-bookings-view/grower-bookings-view';
import { PortalView } from './components/portal-view/portal-view';
import { CalculatorView } from './components/calculator-view/calculator-view';
import { DispatchView } from './components/dispatch-view/dispatch-view';
import { SubscriptionView } from './components/subscription-view/subscription-view';
import { StartupView } from './components/startup-view/startup-view';
import { AdvisorView } from './components/advisor-view/advisor-view';
import { RatesView } from './components/rates-view/rates-view';
import { DriverView } from './components/driver-view/driver-view';
import { OrchardMapView } from './components/orchard-map-view/orchard-map-view';
import { BookingModal } from './components/booking-modal/booking-modal';
import { SprayData } from './services/spray-data';
import { Alert } from './services/alert';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, Header, HomeView, AboutView, ContactView, RegisterView, LoginView, GrowerBookingsView, PortalView, CalculatorView, DispatchView, SubscriptionView, StartupView, AdvisorView, RatesView, DriverView, OrchardMapView, BookingModal],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      const tab = this.router.url.split('?')[0].replace(/^\//, '') || 'home';
      this.sprayService.activeTab.set(tab);
    });
  }

  copyNotification(text: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      void this.alert.toast('Alert copied to clipboard', 'success');
    }
  }
}
