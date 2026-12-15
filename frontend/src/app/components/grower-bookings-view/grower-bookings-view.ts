import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { SprayJob } from '../../models/spray.models';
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
  imports: [CommonModule, MatIconModule, PaginationBar],
  templateUrl: './grower-bookings-view.html',
  styleUrl: './grower-bookings-view.css',
})
export class GrowerBookingsView {
  sprayService = inject(SprayData);

  activeFilter = signal<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  selectedSprayType = signal<string>('ALL');
  searchQuery = signal<string>('');
  bookingsPage = signal<number>(1);
  bookingsPageSize = signal<number>(4);
  selectedJob = signal<SprayJob | null>(null);

  myBookings = computed(() => this.sprayService.growerBookings());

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
      else existing.upcomingCount += 1;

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
        (filter === 'ACTIVE' && !isDone);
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
    return this.myBookings().filter(j => j.status !== 'Completed' && j.status !== 'Invoiced & Fully Paid').length;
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

  setStatusFilter(filter: 'ALL' | 'ACTIVE' | 'COMPLETED'): void {
    this.activeFilter.set(filter);
    this.bookingsPage.set(1);
  }

  setSprayTypeFilter(sprayType: string): void {
    this.selectedSprayType.set(sprayType);
    this.bookingsPage.set(1);
  }

  toggleSprayTypeFilter(sprayType: string): void {
    this.selectedSprayType.set(this.selectedSprayType() === sprayType ? 'ALL' : sprayType);
    this.bookingsPage.set(1);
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
