import { Component, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { SprayJob, JobStatus } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-driver-view',
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PaginationBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './driver-view.html',
  styleUrl: './driver-view.css',
})
export class DriverView {
  activeSection = signal<'runs' | 'logs'>('runs');
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);
  private api = inject(ApiService);

  currentDriver = this.sprayService.currentDriver;
  assignedJobs = this.sprayService.driverAssignedJobs;
  driverLogs = this.sprayService.driverLogs;

  isAdminOrSupervisor = computed(() => {
    const role = this.sprayService.currentUserRole();
    return role === 'ADMIN' || role === 'SUPERVISOR';
  });

  // Search, Filter & Pagination for Runs
  runsSearch = signal<string>('');
  runsStatusFilter = signal<string>('ALL');
  selectedDriverFilter = signal<string>('ALL');
  runsPage = signal<number>(1);
  runsPageSize = signal<number>(4);

  runsQuery = computed(() => ({ page: this.runsPage(), pageSize: this.runsPageSize(), search: this.runsSearch(), status: this.runsStatusFilter(), driverId: this.selectedDriverFilter() }));
  runsResult = toSignal(toObservable(this.runsQuery).pipe(debounceTime(200), switchMap(query => this.api.getBookings(this.sprayService.currentUserRole(), undefined, undefined, query)), map(response => ({ rows: response.bookings.map(job => this.sprayService.mapBackendBooking(job)), total: response.pagination?.total ?? response.bookings.length, page: response.pagination?.page ?? this.runsPage() })), catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1 }))), { initialValue: { rows: [] as SprayJob[], total: 0, page: 1 } });
  filteredRuns = computed(() => this.runsResult().rows);
  safeRunsPage = computed(() => this.runsResult().page);
  runTotal = computed(() => this.runsResult().total);
  paginatedRuns = computed(() => this.runsResult().rows);

  // Search & Pagination for Execution Logs
  logsSearch = signal<string>('');
  logsPage = signal<number>(1);
  logsPageSize = signal<number>(3);

  logsQuery = computed(() => ({ page: this.logsPage(), pageSize: this.logsPageSize(), search: this.logsSearch(), driverId: this.isAdminOrSupervisor() ? this.selectedDriverFilter() : undefined }));
  logsResult = toSignal(toObservable(this.logsQuery).pipe(debounceTime(200), switchMap(query => this.api.getDriverLogs(this.currentDriver()?.id, query)), map(response => ({ rows: response.logs.map(log => this.sprayService.mapBackendDriverLog(log)), total: response.pagination?.total ?? response.logs.length, page: response.pagination?.page ?? this.logsPage() })), catchError(() => of({ rows: [], total: 0, page: 1 }))), { initialValue: { rows: [], total: 0, page: 1 } });
  filteredLogs = computed(() => this.logsResult().rows);
  safeLogsPage = computed(() => this.logsResult().page);
  logTotal = computed(() => this.logsResult().total);
  paginatedLogs = computed(() => this.logsResult().rows);

  selectedJobForLog = signal<SprayJob | null>(null);

  logForm = this.fb.group({
    actualTankeysPumped: [3, [Validators.required, Validators.min(1)]],
    operatingBarPressure: [34.0, [Validators.required, Validators.min(20), Validators.max(50)]],
    hoseLengthDeployedMeters: [200, [Validators.required]],
    dieselConsumedLitres: [4.5],
    chemicalsAppliedSummary: ['Mancozeb 75% WP + Non-ionic sticker spreader'],
    notes: ['Thorough high-pressure wash over top 25ft central leader branches.']
  });

  onRunsSearch(event: Event): void {
    this.runsSearch.set((event.target as HTMLInputElement).value);
    this.runsPage.set(1);
  }

  onRunsStatusFilterChange(event: Event): void {
    this.runsStatusFilter.set((event.target as HTMLSelectElement).value);
    this.runsPage.set(1);
  }

  onDriverFilterChange(event: Event): void {
    this.selectedDriverFilter.set((event.target as HTMLSelectElement).value);
    this.runsPage.set(1);
    this.logsPage.set(1);
  }

  onRunsPageSizeChange(size: number): void {
    this.runsPageSize.set(size);
    this.runsPage.set(1);
  }

  onLogsSearch(event: Event): void {
    this.logsSearch.set((event.target as HTMLInputElement).value);
    this.logsPage.set(1);
  }

  onLogsPageSizeChange(size: number): void {
    this.logsPageSize.set(size);
    this.logsPage.set(1);
  }

  async markEnRoute(job: SprayJob): Promise<void> {
    const ok = await this.alert.confirm({
      title: `Dispatch tractor for ${job.bookingNumber || job.id}?`,
      text: `Confirm tankey filling & en route status for ${job.farmName} (${job.villageName}).`,
      confirmText: 'Mark En Route',
      cancelText: 'Cancel',
      icon: 'question'
    });
    if (!ok) return;

    try {
      await this.sprayService.updateJobStatusByDriver(job.id, 'Tankey Filling & En Route');
      void this.alert.toast(`${job.bookingNumber || job.id} marked Tankey Filling & En Route`, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not update booking status.';
      void this.alert.error('Status Update Failed', message);
    }
  }

  openLogModal(job: SprayJob): void {
    this.selectedJobForLog.set(job);
    this.logForm.patchValue({
      actualTankeysPumped: job.tankeysRequired || 2,
      operatingBarPressure: 34.0,
      hoseLengthDeployedMeters: job.hosePipeLengthMeters || 200,
      dieselConsumedLitres: Math.round((job.tankeysRequired * 1.5) * 10) / 10,
      chemicalsAppliedSummary: `${job.chemicalProduct} (${job.dosagePer100Liters})`,
      notes: `Applied with ${job.sprayGunType} at 34 Bar pressure.`
    });
  }

  async submitLog(): Promise<void> {
    const job = this.selectedJobForLog();
    if (!job || this.logForm.invalid) return;

    const val = this.logForm.value;
    const balanceDue = Math.max(0, job.estimatedCost - job.advanceAmountPaid);

    const ok = await this.alert.confirm({
      title: `Complete run ${job.bookingNumber || job.id} & settle balance?`,
      text: `Log ${val.actualTankeysPumped} tankeys pumped at ${val.operatingBarPressure} Bar for ${job.farmName} and mark field balance of ${this.sprayService.formatInr(balanceDue)} as collected?`,
      confirmText: 'Submit Log & Complete',
      cancelText: 'Back to Form',
      icon: 'question'
    });
    if (!ok) return;

    try {
      await this.sprayService.submitDriverLog({
        jobId: job.id,
        driverId: this.currentDriver().id,
        driverName: this.currentDriver().name,
        actualTankeysPumped: Number(val.actualTankeysPumped) || 2,
        operatingBarPressure: Number(val.operatingBarPressure) || 34,
        hoseLengthDeployedMeters: Number(val.hoseLengthDeployedMeters) || 200,
        dieselConsumedLitres: Number(val.dieselConsumedLitres) || 4.0,
        chemicalsAppliedSummary: val.chemicalsAppliedSummary || '',
        notes: val.notes || ''
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save spray execution log.';
      void this.alert.error('Log Submission Failed', message);
      return;
    }

    this.selectedJobForLog.set(null);
    await this.alert.success(
      'Spray Execution Logged',
      `${job.bookingNumber || job.id} (${job.farmName}) is marked Completed and invoiced.`
    );
  }

  getStatusColor(status: JobStatus): string {
    switch (status) {
      case 'Completed':
        return 'text-teal-800';
      case 'Tankey Filling & En Route':
        return 'text-amber-700';
      case 'Advance Paid & Scheduled':
        return 'text-emerald-800';
      default:
        return 'text-stone-700';
    }
  }
}
