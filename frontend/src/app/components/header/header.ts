import { ChangeDetectionStrategy, Component, inject, signal, computed, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { Router } from '@angular/router';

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
  private router = inject(Router);
  mobileOpen = signal(false);
  notifOpen = signal(false);
  sideNavToggle = output<void>();

  notifSearch = signal<string>('');
  notifFilter = signal<string>('ALL');
  notifPage = signal<number>(1);
  notifPageSize = signal<number>(3);
  showAllNotifications = signal(false);

  visibleNotifications = computed(() => {
    const notifications = this.sprayService.notifications();
    return this.showAllNotifications() ? notifications : notifications.slice(0, 5);
  });

  filteredNotifications = computed(() => {
    const list = this.sprayService.notifications();
    const f = this.notifFilter();
    const q = this.notifSearch().toLowerCase().trim();
    return list.filter(n => {
      const matchFilter = f === 'ALL' || (f === 'UNREAD' ? !n.read : n.status === f);
      const matchQuery = !q ||
        n.growerName.toLowerCase().includes(q) ||
        n.villageName.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        n.jobId.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  });

  safeNotifPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredNotifications().length / Math.max(1, this.notifPageSize())));
    return Math.min(Math.max(1, this.notifPage()), totalPages);
  });

  paginatedNotifications = computed(() => {
    const start = (this.safeNotifPage() - 1) * this.notifPageSize();
    return this.filteredNotifications().slice(start, start + this.notifPageSize());
  });

  onNotifSearch(event: Event): void {
    this.notifSearch.set((event.target as HTMLInputElement).value);
    this.notifPage.set(1);
  }

  onNotifFilterChange(event: Event): void {
    this.notifFilter.set((event.target as HTMLSelectElement).value);
    this.notifPage.set(1);
  }

  onNotifPageSizeChange(size: number): void {
    this.notifPageSize.set(size);
    this.notifPage.set(1);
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
