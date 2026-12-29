import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router } from '@angular/router';
import { distinctUntilChanged, EMPTY, filter, interval, switchMap } from 'rxjs';
import { Header } from './components/header/header';
import { HomeView } from './components/home-view/home-view';
import { AboutView } from './components/about-view/about-view';
import { ContactView } from './components/contact-view/contact-view';
import { RegisterView } from './components/register-view/register-view';
import { LoginView } from './components/login-view/login-view';
import { GrowerOverviewView } from './components/grower-overview-view/grower-overview-view';
import { GrowerOrchardsView } from './components/grower-orchards-view/grower-orchards-view';
import { GrowerSprayBookingsView } from './components/grower-spray-bookings-view/grower-spray-bookings-view';
import { GrowerTreatmentSummaryView } from './components/grower-treatment-summary-view/grower-treatment-summary-view';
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

interface SideNavItem {
  label: string;
  route: string;
  icon: string;
}

interface SideNavGroup {
  id: string;
  label: string;
  items: SideNavItem[];
}

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, Header, HomeView, AboutView, ContactView, RegisterView, LoginView, GrowerOverviewView, GrowerOrchardsView, GrowerSprayBookingsView, GrowerTreatmentSummaryView, PortalView, CalculatorView, DispatchView, SubscriptionView, StartupView, AdvisorView, RatesView, DriverView, OrchardMapView, BookingModal],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  sprayService = inject(SprayData);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  sideNavExpanded = signal(true);
  mobileSideNavOpen = signal(false);
  expandedGroups = signal<Record<string, boolean>>({ orchard: true, operations: true, management: true });

  sideNavGroups = computed<SideNavGroup[]>(() => {
    const role = this.sprayService.currentUserRole();
    if (role === 'GROWER') return [
      { id: 'orchard', label: 'Orchards', items: [
        { label: 'Overview', route: 'grower-bookings', icon: 'dashboard' },
        { label: 'My Orchards', route: 'grower-orchards', icon: 'yard' },
        { label: 'Spray Bookings', route: 'grower-spray-bookings', icon: 'event_note' },
        { label: 'Treatment Summary', route: 'grower-treatment-summary', icon: 'science' },
        { label: 'Orchard Map', route: 'orchard-map', icon: 'map' }
      ] },
      { id: 'operations', label: 'Tools & Services', items: [
        { label: 'Tankey Calculator', route: 'calculator', icon: 'calculate' },
        { label: 'Season Pass', route: 'subscription', icon: 'card_membership' },
        { label: 'Rates', route: 'rates', icon: 'payments' }
      ] }
    ];
    if (role === 'DRIVER') return [
      { id: 'management', label: 'My Work', items: [
        { label: 'Assigned Runs', route: 'driver-bookings', icon: 'assignment' },
        { label: 'Spray Logs', route: 'driver', icon: 'fact_check' }
      ] },
      { id: 'operations', label: 'Tools', items: [
        { label: 'Tankey Calculator', route: 'calculator', icon: 'calculate' }
      ] }
    ];
    if (role === 'ADMIN' || role === 'SUPERVISOR') return [
      { id: 'management', label: 'Operations', items: [
        { label: 'Operations Overview', route: 'dispatch', icon: 'dashboard' },
        { label: 'Booking Records', route: 'dispatch-bookings', icon: 'table_view' },
        { label: 'Fleet Rigs', route: 'driver', icon: 'local_shipping' },
        { label: 'Orchard Ledgers', route: 'subscription', icon: 'receipt_long' }
      ] },
      ...(role === 'ADMIN' ? [{ id: 'admin', label: 'System Admin', items: [
        { label: 'Growers', route: 'admin-growers', icon: 'agriculture' },
        { label: 'Users & Staff', route: 'admin-users', icon: 'manage_accounts' },
        { label: 'Roles', route: 'admin-roles', icon: 'badge' },
        { label: 'Add Staff', route: 'admin-onboard', icon: 'person_add' }
      ] }] : []),
      { id: 'operations', label: 'Services', items: [
        { label: 'Rate Card', route: 'rates', icon: 'payments' },
        { label: 'Agronomist', route: 'advisor', icon: 'psychiatry' }
      ] }
    ];
    return [{ id: 'management', label: 'Agronomy', items: [
      { label: 'Agronomist Advisor', route: 'advisor', icon: 'psychiatry' }
    ] }];
  });

  constructor() {
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      const tab = this.router.url.split('?')[0].replace(/^\//, '') || 'home';
      this.sprayService.activeTab.set(tab);
    });
    interval(30_000).pipe(
      filter(() => this.sprayService.isLoggedIn()),
      switchMap(() => this.sprayService.refreshNotifications()),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
    toObservable(this.sprayService.isLoggedIn).pipe(
      distinctUntilChanged(),
      switchMap((loggedIn) => loggedIn ? this.sprayService.api.streamNotifications() : EMPTY),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((notification) => this.sprayService.receiveRealtimeNotification(notification));
  }

  toggleSideNav(): void {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      this.sideNavExpanded.update((expanded) => !expanded);
      return;
    }
    this.mobileSideNavOpen.update((open) => !open);
  }

  toggleSideNavGroup(groupId: string): void {
    this.expandedGroups.update((groups) => ({ ...groups, [groupId]: !groups[groupId] }));
  }

  toggleSideNavExpansion(): void {
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches) {
      this.mobileSideNavOpen.set(false);
      return;
    }
    this.sideNavExpanded.update((expanded) => !expanded);
  }

  navigateFromSideNav(route: string): void {
    this.sprayService.activeTab.set(route);
    void this.router.navigateByUrl(`/${route}`);
    this.mobileSideNavOpen.set(false);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

}
