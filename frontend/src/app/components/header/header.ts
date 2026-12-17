import { ChangeDetectionStrategy, Component, inject, signal, computed, output } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { ApiService } from '../../services/api.service';
import { Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private api = inject(ApiService);
  private router = inject(Router);
  mobileOpen = signal(false);
  notifOpen = signal(false);
  sideNavToggle = output<void>();

  notifSearch = signal<string>('');
  notifFilter = signal<string>('ALL');
  notifPage = signal<number>(1);
  notifPageSize = signal<number>(3);
  showAllNotifications = signal(false);
  notificationRefresh = signal(0);
  notificationQuery = computed(() => ({ page: this.notifPage(), pageSize: this.showAllNotifications() ? 10 : 5, search: this.notifSearch(), read: this.notifFilter() === 'UNREAD' ? false : undefined, status: this.notifFilter() !== 'ALL' && this.notifFilter() !== 'UNREAD' ? this.notifFilter() : undefined, refresh: this.notificationRefresh() }));
  notificationResult = toSignal(toObservable(this.notificationQuery).pipe(switchMap(({ refresh: _refresh, ...query }) => this.api.getNotifications(undefined, query)), map(response => ({ rows: response.notifications.map(item => this.sprayService.mapBackendNotification(item)), total: response.pagination?.total ?? response.notifications.length, page: response.pagination?.page ?? 1, totalPages: response.pagination?.totalPages ?? 1, unreadCount: response.unreadCount ?? 0 })), catchError(() => of({ rows: [], total: 0, page: 1, totalPages: 1, unreadCount: 0 }))), { initialValue: { rows: [], total: 0, page: 1, totalPages: 1, unreadCount: 0 } });
  visibleNotifications = computed(() => this.notificationResult().rows);

  onNotifSearch(event: Event): void {
    this.notifSearch.set((event.target as HTMLInputElement).value);
    this.notifPage.set(1);
  }

  onNotifFilterChange(event: Event): void {
    this.notifFilter.set((event.target as HTMLSelectElement).value);
    this.notifPage.set(1);
  }

  onNotifPageSizeChange(size: number): void {
    this.showAllNotifications.set(size > 5);
    this.notifPage.set(1);
  }

  changeNotificationPage(direction: -1 | 1): void {
    const nextPage = this.notificationResult().page + direction;
    if (nextPage >= 1 && nextPage <= this.notificationResult().totalPages) this.notifPage.set(nextPage);
  }

  userInitials = computed(() => {
    const name = this.sprayService.currentUser()?.name || 'Grower';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  });

  formatRoleTitle(role: string): string {
    switch (role) {
      case 'ADMIN':
        return 'Depot Administrator';
      case 'DRIVER':
        return 'Rig Operator';
      case 'AGRONOMIST':
        return 'Crop Consultant';
      case 'SUPERVISOR':
        return 'Cluster Supervisor';
      default:
        return 'Orchard Owner';
    }
  }

  onBrandClick(): void {
    if (this.sprayService.isLoggedIn()) {
      const role = this.sprayService.currentUserRole();
      if (role === 'DRIVER') {
        this.setTab('driver-bookings');
      } else if (role === 'ADMIN') {
        this.setTab('dispatch');
      } else {
        this.setTab('grower-bookings');
      }
    } else {
      this.setTab('home');
    }
  }

  async confirmLogout(): Promise<void> {
    const ok = await this.alert.confirm({
      title: 'Sign Out of G&M Agrotech Solutions?',
      text: 'You will return to the public home screen. Any saved bookings and ledgers remain safely stored.',
      confirmText: 'Sign Out',
      cancelText: 'Stay Signed In',
      icon: 'question'
    });
    if (!ok) return;
    this.notifOpen.set(false);
    this.sprayService.logout();
    void this.alert.toast('Signed out successfully', 'info');
  }

  setTab(tab: string): void {
    this.sprayService.activeTab.set(tab);
    void this.router.navigateByUrl(tab === 'home' ? '/' : `/${tab}`);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
