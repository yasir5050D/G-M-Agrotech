import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { SprayJob, JobStatus, EquipmentType, DailyDateAvailability } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { AdminGrowersView } from '../admin-growers-view/admin-growers-view';
import { AdminUsersView } from '../admin-users-view/admin-users-view';
import { AdminRolesView } from '../admin-roles-view/admin-roles-view';
import { AdminOnboardView } from '../admin-onboard-view/admin-onboard-view';
import { Subject, debounceTime, distinctUntilChanged, filter, map, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-dispatch-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, PaginationBar, AdminGrowersView, AdminUsersView, AdminRolesView, AdminOnboardView],
  templateUrl: './dispatch-view.html',
  styleUrl: './dispatch-view.css',
})
export class DispatchView {
  activeSection = signal<'overview' | 'bookings' | 'growers' | 'users' | 'roles' | 'onboard'>('overview');
  sprayService = inject(SprayData);
  private router = inject(Router);
  private alert = inject(Alert);
  private destroyRef = inject(DestroyRef);
  private weatherVillageChanges = new Subject<string>();

  constructor() {
    effect(() => {
      const routeSection: Record<string, 'growers' | 'users' | 'roles' | 'onboard'> = {
        'admin-growers': 'growers',
        'admin-users': 'users',
        'admin-roles': 'roles',
        'admin-onboard': 'onboard'
      };
      const route = this.sprayService.activeTab();
      if (routeSection[route]) {
        this.activeSection.set(routeSection[route]);
      } else if (route === 'dispatch') {
        this.activeSection.set('overview');
      }
    });
    this.weatherVillageChanges.pipe(
      map((village) => village.trim()),
      filter((village) => village.length > 0),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((village) => this.sprayService.fetchRealtimeWeatherStream(village)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  isLiveMode = signal<boolean>(true);
  windSpeed = signal(4.8);
  temperature = signal(64);
  humidity = signal(62);

  selectedFilter = signal<string>('All');
  selectedVillage = signal<string>('All');
  selectedTreatment = signal<string>('All');
  selectedDateFilter = signal<string>('All');
  sortOrder = signal<'date-desc' | 'date-asc' | 'kanals-desc' | 'cost-desc'>('date-desc');
  searchQuery = signal<string>('');
  jobsPage = signal<number>(1);
  jobsPageSize = signal<number>(5);

  statusFilters = [
    'All',
    'Advance Paid & Scheduled',
    'Booking Requested & Confirmed',
    'Tankey Filling & En Route',
    'Quote Pending',
    'Completed',
    'Invoiced & Fully Paid',
    'Waitlist (Capacity Full)'
  ];

  activeComplianceJob = signal<SprayJob | null>(null);
  newJobModalOpen = signal(false);

  isManagementPage = computed(() => ['growers', 'users', 'roles', 'onboard'].includes(this.activeSection()));

  // Executive Dashboard Metrics
  totalAccountsCount = computed(() => this.sprayService.getAllKnownUsers().length);

  advanceCollectionPct = computed(() => {
    const rev = this.sprayService.totalRevenueInr();
    if (rev <= 0) return 0;
    return Math.round((this.sprayService.advancePaidTotalAmount() / rev) * 100);
  });

  remainingBalanceDue = computed(() => {
    return this.sprayService.jobs().reduce((sum, j) => {
      if (j.status === 'Waitlist (Capacity Full)') return sum;
      return sum + Math.max(0, (j.estimatedCost || 0) - (j.advanceAmountPaid || 0));
    }, 0);
  });

  waitlistCount = computed(() => {
    return this.sprayService.jobs().filter(j => j.status === 'Waitlist (Capacity Full)').length;
  });

  availableDriversCount = computed(() => {
    return this.sprayService.availableDrivers().filter(d => d.status === 'AVAILABLE').length;
  });

  dashboardSlotWindows = computed<DailyDateAvailability[]>(() => {
    const dateSet = new Set<string>();
    for (const j of this.sprayService.jobs()) {
      if (j.targetDate && j.status !== 'Completed' && j.status !== 'Waitlist (Capacity Full)') {
        dateSet.add(j.targetDate);
      }
    }
    const upcoming = this.sprayService.getUpcomingDatesAvailability(7);
    for (const u of upcoming) {
      dateSet.add(u.date);
    }
    return Array.from(dateSet)
      .sort()
      .slice(0, 6)
      .map(d => this.sprayService.getDateAvailability(d));
  });

  countActiveJobsForDriver(driverId: string): number {
    return this.sprayService.jobs().filter(j =>
      j.assignedDriverId === driverId &&
      j.status !== 'Completed' &&
      j.status !== 'Invoiced & Fully Paid' &&
      j.status !== 'Waitlist (Capacity Full)'
    ).length;
  }

  openAdminSection(section: 'admin-growers' | 'admin-users' | 'admin-roles' | 'admin-onboard'): void {
    void this.router.navigateByUrl(`/${section}`);
  }

  newJobForm = new FormGroup({
    clientName: new FormControl('Ghulam Nabi', { nonNullable: true, validators: [Validators.required] }),
    farmName: new FormControl('Nabi Apple Block', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('+91 94191 88776', { nonNullable: true, validators: [Validators.required] }),
    villageName: new FormControl('Keller (Main Town & Tehsil HQ)', { nonNullable: true, validators: [Validators.required] }),
    kanals: new FormControl<number>(12, { nonNullable: true, validators: [Validators.min(1)] }),
    equipmentType: new FormControl<EquipmentType>('Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)', { nonNullable: true }),
    targetDate: new FormControl(new Date().toISOString().substring(0, 10), { nonNullable: true, validators: [Validators.required] }),
    advanceAmount: new FormControl<number>(2025, { nonNullable: true }),
    paymentMethod: new FormControl<'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher'>('UPI / Instant Bank Pay', { nonNullable: true }),
    chemicalProduct: new FormControl('Mancozeb 75% WP + Captan Protective Mix')
  });

  currentWeather = computed(() => {
    if (this.isLiveMode()) {
      return this.sprayService.liveWeather();
    }
    return this.sprayService.evaluateWeather(this.windSpeed(), this.temperature(), this.humidity());
  });

  async refreshWeather(): Promise<void> {
    const w = await this.sprayService.fetchRealtimeWeather();
    if (w.driftRisk === 'Unsafe') {
      void this.alert.toast(`Drift Hazard: Wind ${w.windSpeedMph} MPH in ${w.locationName}`, 'warning');
    } else {
      void this.alert.toast(`Weather telemetry synced (${w.windSpeedMph} MPH, RH ${w.humidityPercent}%)`, 'success');
    }
  }

  onVillageWeatherChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val) this.weatherVillageChanges.next(val);
  }

  toggleLiveMode(): void {
    if (this.isLiveMode()) {
      const live = this.sprayService.liveWeather();
      this.windSpeed.set(live.windSpeedMph);
      this.temperature.set(live.temperatureF);
      this.humidity.set(live.humidityPercent);
      this.isLiveMode.set(false);
      void this.alert.toast('Switched to Drift Simulation Mode', 'info');
    } else {
      this.isLiveMode.set(true);
      void this.alert.toast('Switched to Live Telemetry Mode', 'success');
    }
  }

  syncToLiveTelemetry(): void {
    const live = this.sprayService.liveWeather();
    this.windSpeed.set(live.windSpeedMph);
    this.temperature.set(live.temperatureF);
    this.humidity.set(live.humidityPercent);
    this.isLiveMode.set(true);
    void this.alert.toast('Synced with live OpenWeatherMap telemetry', 'success');
  }

  availableJobVillages = computed(() => {
    const set = new Set<string>();
    for (const j of this.sprayService.jobs()) {
      if (j.villageName) set.add(j.villageName);
    }
    return Array.from(set).sort();
  });

  availableJobTreatments = computed(() => {
    const set = new Set<string>();
    for (const j of this.sprayService.jobs()) {
      if (j.treatmentType) set.add(j.treatmentType);
    }
    return Array.from(set).sort();
  });

  hasActiveJobFilters = computed(() => {
    return (
      this.selectedFilter() !== 'All' ||
      this.selectedVillage() !== 'All' ||
      this.selectedTreatment() !== 'All' ||
      this.selectedDateFilter() !== 'All' ||
      this.searchQuery().trim().length > 0
    );
  });

  statusCount(status: string): number {
    const list = this.sprayService.jobs();
    if (status === 'All') return list.length;
    return list.filter(j => j.status === status).length;
  }

  filteredJobs = computed(() => {
    const list = this.sprayService.jobs();
    const filter = this.selectedFilter();
    const village = this.selectedVillage();
    const treatment = this.selectedTreatment();
    const dateFilter = this.selectedDateFilter();
    const q = this.searchQuery().toLowerCase().trim();
    const order = this.sortOrder();

    const filtered = list.filter(job => {
      const matchFilter = filter === 'All' || job.status === filter;
      const matchVillage = village === 'All' || job.villageName === village;
      const matchTreatment = treatment === 'All' || job.treatmentType === treatment;
      const matchDate = dateFilter === 'All' || job.targetDate === dateFilter;
      const matchQuery = !q ||
        job.farmName.toLowerCase().includes(q) ||
        job.clientName.toLowerCase().includes(q) ||
        job.villageName.toLowerCase().includes(q) ||
        job.id.toLowerCase().includes(q) ||
        (job.phone && job.phone.toLowerCase().includes(q)) ||
        (job.chemicalProduct && job.chemicalProduct.toLowerCase().includes(q)) ||
        (job.treatmentType && job.treatmentType.toLowerCase().includes(q)) ||
        (job.assignedDriverName && job.assignedDriverName.toLowerCase().includes(q));
      return matchFilter && matchVillage && matchTreatment && matchDate && matchQuery;
    });

    return [...filtered].sort((a, b) => {
      if (order === 'date-asc') {
        return a.targetDate.localeCompare(b.targetDate);
      }
      if (order === 'kanals-desc') {
        return (b.kanals || 0) - (a.kanals || 0);
      }
      if (order === 'cost-desc') {
        return (b.estimatedCost || 0) - (a.estimatedCost || 0);
      }
      return b.targetDate.localeCompare(a.targetDate);
    });
  });

  safeJobsPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredJobs().length / Math.max(1, this.jobsPageSize())));
    return Math.min(Math.max(1, this.jobsPage()), totalPages);
  });

  paginatedJobs = computed(() => {
    const start = (this.safeJobsPage() - 1) * this.jobsPageSize();
    return this.filteredJobs().slice(start, start + this.jobsPageSize());
  });

  setStatusFilter(status: string): void {
    this.selectedFilter.set(status);
    this.jobsPage.set(1);
  }

  setDateFilter(date: string): void {
    this.selectedDateFilter.set(date);
    this.jobsPage.set(1);
  }

  toggleDateFilter(date: string): void {
    this.selectedDateFilter.set(this.selectedDateFilter() === date ? 'All' : date);
    this.jobsPage.set(1);
  }

  onVillageFilterChange(event: Event): void {
    this.selectedVillage.set((event.target as HTMLSelectElement).value);
    this.jobsPage.set(1);
  }

  onTreatmentFilterChange(event: Event): void {
    this.selectedTreatment.set((event.target as HTMLSelectElement).value);
    this.jobsPage.set(1);
  }

  onSortOrderChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as 'date-desc' | 'date-asc' | 'kanals-desc' | 'cost-desc';
    this.sortOrder.set(val);
    this.jobsPage.set(1);
  }

  onJobsPageSizeChange(size: number): void {
    this.jobsPageSize.set(size);
    this.jobsPage.set(1);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.jobsPage.set(1);
  }

  resetJobFilters(): void {
    this.selectedFilter.set('All');
    this.selectedVillage.set('All');
    this.selectedTreatment.set('All');
    this.selectedDateFilter.set('All');
    this.searchQuery.set('');
    this.sortOrder.set('date-desc');
    this.jobsPage.set(1);
    void this.alert.toast('All table filters cleared', 'info');
  }

  updateWind(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.windSpeed.set(val);
    this.isLiveMode.set(false);
  }

  updateTemp(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.temperature.set(val);
    this.isLiveMode.set(false);
  }

  updateHumidity(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.humidity.set(val);
    this.isLiveMode.set(false);
  }

  updateSearch(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchQuery.set(val);
    this.jobsPage.set(1);
  }

  async changeJobStatus(job: SprayJob, event: Event): Promise<void> {
    const selectEl = event.target as HTMLSelectElement;
    const nextStatus = selectEl.value as JobStatus;
    if (nextStatus === job.status) return;

    const ok = await this.alert.confirm({
      title: `Update ${job.id} Status?`,
      text: `Change dispatch status for ${job.farmName} (${job.clientName}) from "${job.status}" to "${nextStatus}"?`,
      confirmText: 'Update Status',
      cancelText: 'Keep Current',
      icon: nextStatus === 'Waitlist (Capacity Full)' ? 'warning' : 'question'
    });

    if (!ok) {
      selectEl.value = job.status;
      return;
    }

    try {
      await this.sprayService.updateJobStatus(job.id, nextStatus);
      void this.alert.toast(`${job.id} status set to ${nextStatus}`, 'success');
    } catch (error) {
      selectEl.value = job.status;
      const message = error instanceof Error ? error.message : 'Could not update booking status.';
      void this.alert.error('Status Update Failed', message);
    }
  }

  async deleteJob(job: SprayJob): Promise<void> {
    const ok = await this.alert.confirm({
      danger: true,
      title: `Delete Dispatch ${job.id}?`,
      text: `Permanently delete ${job.farmName} (${job.clientName}, ${job.villageName}) from dispatch records? This cannot be undone.`,
      confirmText: 'Delete Record',
      cancelText: 'Cancel'
    });
    if (!ok) return;

    try {
      await this.sprayService.deleteJob(job.id);
      void this.alert.toast(`Deleted booking ${job.id}`, 'info');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not delete booking.';
      void this.alert.error('Delete Failed', message);
    }
  }

  openComplianceLog(job: SprayJob): void {
    this.activeComplianceJob.set(job);
  }

  printComplianceLog(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  async submitNewJob(): Promise<void> {
    if (this.newJobForm.invalid) return;
    const val = this.newJobForm.value;

    const matchVil = this.sprayService.villages().find(v => v.name === val.villageName);
    const dist = matchVil ? matchVil.distanceKm : 1.5;
    const kanals = val.kanals || 12;
    const acres = kanals / 8.0;
    const tankeysReq = Math.max(1, Math.ceil(kanals / 4.5));
    const rc = this.sprayService.rateCard();
    const est = tankeysReq * (rc.ratePer1500LTankeyInr || 2625);
    const adv = Number(val.advanceAmount) || 0;

    const ok = await this.alert.confirm({
      title: 'Create Orchard Dispatch?',
      text: `Schedule ${val.farmName} (${kanals} Kanals, ${tankeysReq} tankeys) in ${val.villageName} for ${val.targetDate} at ${this.sprayService.formatInr(est)}?`,
      confirmText: 'Create Dispatch',
      cancelText: 'Review',
      icon: 'question'
    });
    if (!ok) return;

    try {
      const created = await this.sprayService.createBookingRequest({
        clientName: val.clientName || '',
        farmName: val.farmName || '',
        phone: val.phone || '',
        email: '',
        villageName: val.villageName || '',
        kanals,
        appleTreeType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
        appleStage: 'Fruit Development (Pea to Walnut Size)',
        appleVariety: 'Kulu & Red Delicious',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        tankeySizeLiters: 1500,
        hosePipeLengthMeters: 200,
        targetDate: val.targetDate || new Date().toISOString().substring(0, 10),
        preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
        chemicalProduct: val.chemicalProduct || 'Mancozeb 75% WP + Captan',
        advancePaid: adv,
        paymentMethod: val.paymentMethod
      });
      this.newJobModalOpen.set(false);
      await this.alert.success(
        'Orchard Dispatch Scheduled',
        `Token ${created.job.id} created for ${created.job.farmName} in ${created.job.villageName} on ${created.job.targetDate}.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create dispatch.';
      await this.alert.error('Dispatch Failed', message);
    }
  }
}
