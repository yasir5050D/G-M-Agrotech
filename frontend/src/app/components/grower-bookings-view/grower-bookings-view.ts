import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { AppleTreeType, GrowerOrchard, SprayJob } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';

interface SprayUsageStat {
  treatmentType: string;
  count: number;
  completedCount: number;
  upcomingCount: number;
  totalTankeys: number;
  totalLitres: number;
  totalKanals: number;
  chemicalsLabel: string;
  lastDate: string;
}

@Component({
  selector: 'app-grower-bookings-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PaginationBar],
  templateUrl: './grower-bookings-view.html',
  styleUrl: './grower-bookings-view.css',
})
export class GrowerBookingsView {
  sprayService = inject(SprayData);
  private alert = inject(Alert);

  activeMenu = signal<'OVERVIEW' | 'ORCHARDS' | 'BOOKINGS' | 'TREATMENTS'>('OVERVIEW');
  showOrchardForm = signal(false);
  activeFilter = signal<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  selectedSprayType = signal<string>('ALL');
  searchQuery = signal<string>('');
  bookingsPage = signal<number>(1);
  bookingsPageSize = signal<number>(4);
  selectedJob = signal<SprayJob | null>(null);
  expandedOrchardId = signal<string | null>(null);
  orchardsPage = signal(1);
  orchardsPageSize = signal(4);
  sprayStatsPage = signal(1);
  sprayStatsPageSize = signal(6);
  orchardHistoryPage = signal(1);
  orchardHistoryPageSize = signal(5);
  isSavingOrchard = signal(false);
  orchardError = signal('');

  orchardForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    villageName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    areaKanals: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0.1)] }),
    treeCount: new FormControl(100, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    appleTreeType: new FormControl<AppleTreeType>('Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', { nonNullable: true }),
    appleVariety: new FormControl('Red Delicious', { nonNullable: true, validators: [Validators.required] })
  });

  myBookings = computed(() => this.sprayService.growerBookings());
  orchardSprayJobs = computed(() => this.sprayService.orchards().map((orchard) => ({
    orchard,
    jobs: this.myBookings().filter((job) => job.orchardId === orchard.id)
  })));
  paginatedOrchards = computed(() => {
    const start = (this.orchardsPage() - 1) * this.orchardsPageSize();
    return this.sprayService.orchards().slice(start, start + this.orchardsPageSize());
  });
  paginatedOrchardSprayJobs = computed(() => {
    const start = (this.orchardsPage() - 1) * this.orchardsPageSize();
    return this.orchardSprayJobs().slice(start, start + this.orchardsPageSize());
  });
  paginatedSprayUsageSummary = computed(() => {
    const start = (this.sprayStatsPage() - 1) * this.sprayStatsPageSize();
    return this.sprayUsageSummary().slice(start, start + this.sprayStatsPageSize());
  });

  bookForOrchard(orchard: GrowerOrchard): void {
    this.sprayService.openBookingModal({ orchardId: orchard.id });
  }

  paginatedOrchardHistory(jobs: SprayJob[]): SprayJob[] {
    const start = (this.orchardHistoryPage() - 1) * this.orchardHistoryPageSize();
    return jobs.slice(start, start + this.orchardHistoryPageSize());
  }

  toggleOrchardHistory(id: string): void {
    this.expandedOrchardId.set(this.expandedOrchardId() === id ? null : id);
    this.orchardHistoryPage.set(1);
  }

  onOrchardPageSizeChange(size: number): void {
    this.orchardsPageSize.set(size);
    this.orchardsPage.set(1);
  }

  onSprayStatsPageSizeChange(size: number): void {
    this.sprayStatsPageSize.set(size);
    this.sprayStatsPage.set(1);
  }

  onOrchardHistoryPageSizeChange(size: number): void {
    this.orchardHistoryPageSize.set(size);
    this.orchardHistoryPage.set(1);
  }

  activeOrchardJobCount(jobs: SprayJob[]): number {
    return jobs.filter((job) => job.status !== 'Completed' && job.status !== 'Invoiced & Fully Paid' && job.status !== 'Cancelled').length;
  }

  sprayUsageSummary = computed<SprayUsageStat[]>(() => {
    const bookings = this.myBookings();
    const map = new Map<string, {
      count: number;
      completedCount: number;
      upcomingCount: number;
      totalTankeys: number;
      totalLitres: number;
      totalKanals: number;
      chemicals: Set<string>;
      lastDate: string;
    }>();

    for (const j of bookings) {
      const key = j.treatmentType || 'Standard Orchard Spray';
      const existing = map.get(key) || {
        count: 0,
        completedCount: 0,
        upcomingCount: 0,
        totalTankeys: 0,
        totalLitres: 0,
        totalKanals: 0,
        chemicals: new Set<string>(),
        lastDate: j.targetDate || ''
      };
      existing.count += 1;
      const isDone = j.status === 'Completed' || j.status === 'Invoiced & Fully Paid';
      if (isDone) existing.completedCount += 1;
      else if (j.status !== 'Cancelled') existing.upcomingCount += 1;

      const tCount = j.tankeysRequired || 1;
      const tSize = j.tankeySizeLiters || 1500;
      existing.totalTankeys += tCount;
      existing.totalLitres += tCount * tSize;
      existing.totalKanals += j.kanals || 0;
      if (j.chemicalProduct) existing.chemicals.add(j.chemicalProduct);
      if (j.targetDate && j.targetDate > existing.lastDate) {
        existing.lastDate = j.targetDate;
      }
      map.set(key, existing);
    }

    const result: SprayUsageStat[] = [];
    map.forEach((val, treatmentType) => {
      result.push({
        treatmentType,
        count: val.count,
        completedCount: val.completedCount,
        upcomingCount: val.upcomingCount,
        totalTankeys: val.totalTankeys,
        totalLitres: val.totalLitres,
        totalKanals: val.totalKanals,
        chemicalsLabel: Array.from(val.chemicals).join(' · ') || treatmentType,
        lastDate: val.lastDate || 'Scheduled'
      });
    });

    return result.sort((a, b) => b.count - a.count);
  });

  filteredBookings = computed(() => {
    const list = this.myBookings();
    const filter = this.activeFilter();
    const sprayType = this.selectedSprayType();
    const q = this.searchQuery().toLowerCase().trim();

    return list.filter(j => {
      const isDone = j.status === 'Completed' || j.status === 'Invoiced & Fully Paid';
      const matchStatus =
        filter === 'ALL' ||
        (filter === 'COMPLETED' && isDone) ||
        (filter === 'ACTIVE' && !isDone && j.status !== 'Cancelled');
      const matchSpray = sprayType === 'ALL' || j.treatmentType === sprayType;
      const matchQuery = !q ||
        j.id.toLowerCase().includes(q) ||
        j.treatmentType.toLowerCase().includes(q) ||
        j.chemicalProduct.toLowerCase().includes(q) ||
        j.villageName.toLowerCase().includes(q) ||
        j.farmName.toLowerCase().includes(q) ||
        j.targetDate.toLowerCase().includes(q);
      return matchStatus && matchSpray && matchQuery;
    });
  });

  safeBookingsPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredBookings().length / Math.max(1, this.bookingsPageSize())));
    return Math.min(Math.max(1, this.bookingsPage()), totalPages);
  });

  paginatedBookings = computed(() => {
    const start = (this.safeBookingsPage() - 1) * this.bookingsPageSize();
    return this.filteredBookings().slice(start, start + this.bookingsPageSize());
  });

  upcomingCount = computed(() => {
    return this.myBookings().filter(j => j.status !== 'Completed' && j.status !== 'Invoiced & Fully Paid' && j.status !== 'Cancelled').length;
  });

  completedCount = computed(() => {
    return this.myBookings().filter(j => j.status === 'Completed' || j.status === 'Invoiced & Fully Paid').length;
  });

  totalTankeysBooked = computed(() => {
    return this.myBookings().reduce((sum, j) => sum + (j.tankeysRequired || 0), 0);
  });

  totalLitresBooked = computed(() => {
    return this.myBookings().reduce((sum, j) => sum + ((j.tankeysRequired || 0) * (j.tankeySizeLiters || 1500)), 0);
  });

  totalKanalsBooked = computed(() => {
    return this.myBookings().reduce((sum, j) => sum + (j.kanals || 0), 0);
  });

  totalPaidInr = computed(() => {
    return this.myBookings().reduce((sum, j) => sum + (j.advanceAmountPaid || 0), 0);
  });

  async addOrchard(): Promise<void> {
    if (this.orchardForm.invalid || this.isSavingOrchard()) {
      this.orchardForm.markAllAsTouched();
      return;
    }
    this.isSavingOrchard.set(true);
    this.orchardError.set('');
    try {
      const orchard = await this.sprayService.createOrchard(this.orchardForm.getRawValue());
      this.orchardForm.reset({
        name: '',
        villageName: this.sprayService.currentUser()?.villageName || '',
        areaKanals: 1,
        treeCount: 100,
        appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
        appleVariety: 'Red Delicious'
      });
      void this.alert.toast(`${orchard.name} added to your orchards`, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save orchard.';
      this.orchardError.set(message);
      void this.alert.error('Orchard Not Saved', message);
    } finally {
      this.isSavingOrchard.set(false);
    }
  }

  async removeOrchard(orchard: GrowerOrchard): Promise<void> {
    const confirmed = await this.alert.confirm({
      title: `Remove ${orchard.name}?`,
      text: 'Existing bookings will remain in your booking history.',
      confirmText: 'Remove Orchard',
      cancelText: 'Keep Orchard',
      danger: true
    });
    if (!confirmed) return;
    try {
      await this.sprayService.deleteOrchard(orchard.id);
      void this.alert.toast(`${orchard.name} removed`, 'info');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not remove orchard.';
      void this.alert.error('Orchard Not Removed', message);
    }
  }

  async cancelBooking(job: SprayJob): Promise<void> {
    const cancellable = ['Quote Pending', 'Booking Requested & Confirmed', 'Advance Paid & Scheduled'];
    if (!cancellable.includes(job.status)) return;
    const confirmed = await this.alert.confirm({
      title: `Cancel spray run ${job.bookingNumber || job.id}?`,
      text: 'The booking will be removed from the active schedule. Contact the team about any advance payment refund.',
      confirmText: 'Cancel Spray Run',
      cancelText: 'Keep Booking',
      danger: true
    });
    if (!confirmed) return;
    try {
      await this.sprayService.cancelGrowerBooking(job.id);
      void this.alert.toast(`Spray run ${job.bookingNumber || job.id} cancelled`, 'info');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not cancel this spray run.';
      void this.alert.error('Booking Not Cancelled', message);
    }
  }

  setStatusFilter(filter: 'ALL' | 'ACTIVE' | 'COMPLETED'): void {
    this.activeFilter.set(filter);
    this.bookingsPage.set(1);
    this.activeMenu.set('BOOKINGS');
  }

  setSprayTypeFilter(sprayType: string): void {
    this.selectedSprayType.set(sprayType);
    this.bookingsPage.set(1);
  }

  toggleSprayTypeFilter(sprayType: string): void {
    this.selectedSprayType.set(this.selectedSprayType() === sprayType ? 'ALL' : sprayType);
    this.bookingsPage.set(1);
    this.activeMenu.set('BOOKINGS');
  }

  onSprayTypeDropdownChange(event: Event): void {
    this.selectedSprayType.set((event.target as HTMLSelectElement).value);
    this.bookingsPage.set(1);
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.bookingsPage.set(1);
  }

  onBookingsPageSizeChange(size: number): void {
    this.bookingsPageSize.set(size);
    this.bookingsPage.set(1);
  }
}
