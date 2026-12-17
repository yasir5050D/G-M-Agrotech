import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, computed } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { SprayJob, JobStatus, EquipmentType, UserAccount, DailyDateAvailability } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { Subject, debounceTime, distinctUntilChanged, filter, map, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-dispatch-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, PaginationBar],
  templateUrl: './dispatch-view.html',
  styleUrl: './dispatch-view.css',
})
export class DispatchView {
  activeSection = signal<'overview' | 'bookings'>('overview');
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private destroyRef = inject(DestroyRef);
  private weatherVillageChanges = new Subject<string>();

  constructor() {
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

  // Admin Staff & User Management Modal State
  userMgmtModalOpen = signal(false);
  mgmtTab = signal<'directory' | 'onboard' | 'roles'>('directory');
  staffSearchQuery = signal('');
  staffRoleFilter = signal<string>('ALL');
  usersPage = signal<number>(1);
  usersPageSize = signal<number>(5);
  roleSearchQuery = signal<string>('');
  rolesPage = signal<number>(1);
  rolesPageSize = signal<number>(4);
  onboardError = signal('');
  onboardSuccess = signal('');
  isCreatingStaff = signal(false);
  roleModalError = signal('');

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

  availableStaffRoles = computed(() => {
    return this.sprayService.dynamicRoles().filter(r => r.toUpperCase() !== 'ADMIN');
  });

  filteredUsers = computed(() => {
    const list = this.sprayService.getAllKnownUsers();
    const roleFilter = this.staffRoleFilter();
    const q = this.staffSearchQuery().toLowerCase().trim();
    return list.filter(u => {
      const matchRole = roleFilter === 'ALL' || u.role.toUpperCase() === roleFilter.toUpperCase();
      const matchQuery = !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.villageName && u.villageName.toLowerCase().includes(q)) ||
        (u.farmName && u.farmName.toLowerCase().includes(q)) ||
        (u.phone && u.phone.toLowerCase().includes(q));
      return matchRole && matchQuery;
    });
  });

  safeUsersPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredUsers().length / Math.max(1, this.usersPageSize())));
    return Math.min(Math.max(1, this.usersPage()), totalPages);
  });

  paginatedUsers = computed(() => {
    const start = (this.safeUsersPage() - 1) * this.usersPageSize();
    return this.filteredUsers().slice(start, start + this.usersPageSize());
  });

  filteredRoles = computed(() => {
    const q = this.roleSearchQuery().toLowerCase().trim();
    const roles = this.sprayService.dynamicRoles();
    if (!q) return roles;
    return roles.filter(r => r.toLowerCase().includes(q));
  });

  safeRolesPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredRoles().length / Math.max(1, this.rolesPageSize())));
    return Math.min(Math.max(1, this.rolesPage()), totalPages);
  });

  paginatedRoles = computed(() => {
    const start = (this.safeRolesPage() - 1) * this.rolesPageSize();
    return this.filteredRoles().slice(start, start + this.rolesPageSize());
  });

  countUsersInRole(role: string): number {
    return this.sprayService.getAllKnownUsers().filter(u => u.role.toUpperCase() === role.toUpperCase()).length;
  }

  staffForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    role: new FormControl('DRIVER', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('staff123', { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] }),
    tractorModel: new FormControl('Standard 4WD Orchard Rig', { nonNullable: true }),
    trolleyNumber: new FormControl('JK-03-TR-5541 (1,500L Tankey)', { nonNullable: true }),
    assignedZone: new FormControl('Core Service Belt (0-4 km)', { nonNullable: true })
  });

  updateStaffSearch(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.staffSearchQuery.set(val);
    this.usersPage.set(1);
  }

  onStaffRoleFilterChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.staffRoleFilter.set(val);
    this.usersPage.set(1);
  }

  onUsersPageSizeChange(size: number): void {
    this.usersPageSize.set(size);
    this.usersPage.set(1);
  }

  updateRoleSearch(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.roleSearchQuery.set(val);
    this.rolesPage.set(1);
  }

  onRolesPageSizeChange(size: number): void {
    this.rolesPageSize.set(size);
    this.rolesPage.set(1);
  }

  async onboardStaff(): Promise<void> {
    if (this.staffForm.invalid) return;

    const val = this.staffForm.value;
    const ok = await this.alert.confirm({
      title: `Onboard ${val.name} as ${val.role}?`,
      text: `Create active login credentials for ${val.email} under G&M Agrotech Solutions depot operations?`,
      confirmText: 'Activate Account',
      cancelText: 'Review',
      icon: 'question'
    });
    if (!ok) return;

    this.onboardError.set('');
    this.onboardSuccess.set('');
    this.isCreatingStaff.set(true);

    const res = await this.sprayService.adminRegisterStaff({
      name: (val.name || '').trim(),
      email: (val.email || '').trim(),
      phone: (val.phone || '').trim(),
      role: (val.role || 'DRIVER').trim().toUpperCase(),
      password: (val.password || 'staff123').trim(),
      tractorModel: val.tractorModel || undefined,
      trolleyNumber: val.trolleyNumber || undefined,
      assignedZone: val.assignedZone || undefined
    });

    this.isCreatingStaff.set(false);

    if (!res.success && res.error) {
      this.onboardError.set(res.error);
      void this.alert.error('Onboarding Failed', res.error);
    } else {
      const msg = `Account created for ${val.name} (${val.role}) with instant access.`;
      this.onboardSuccess.set(msg);
      this.staffForm.patchValue({
        name: '',
        email: '',
        phone: ''
      });
      this.mgmtTab.set('directory');
      void this.alert.success('Staff Account Activated', msg);
    }
  }

  async deleteStaff(u: UserAccount): Promise<void> {
    const ok = await this.alert.confirm({
      danger: true,
      title: `Remove Account for ${u.name}?`,
      text: `Revoke access for ${u.email} (${u.role})? This cannot be undone.`,
      confirmText: 'Remove Account',
      cancelText: 'Keep User'
    });
    if (!ok) return;

    const res = await this.sprayService.adminDeleteUser(u.id);
    if (res.success) {
      void this.alert.toast(`Removed ${u.name}`, 'info');
    } else if (res.error) {
      void this.alert.error('Cannot Remove User', res.error);
    }
  }

  async addRole(raw: string, inputEl: HTMLInputElement): Promise<void> {
    if (this.sprayService.currentUserRole() !== 'ADMIN') {
      this.roleModalError.set('Unauthorized: Only administrators can add or manage system roles.');
      return;
    }
    const trimmed = raw.trim().toUpperCase();
    if (!trimmed) {
      this.roleModalError.set('Please enter a role name.');
      return;
    }
    const res = await this.sprayService.addDynamicRole(trimmed);
    if (!res.success && res.error) {
      this.roleModalError.set(res.error);
      return;
    }
    this.roleModalError.set('');
    inputEl.value = '';
    void this.alert.toast(`Role ${trimmed} added`, 'success');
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
