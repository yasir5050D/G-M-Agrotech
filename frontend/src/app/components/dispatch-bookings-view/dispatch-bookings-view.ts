import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { SprayJob } from '../../models/spray.models';
import { Alert } from '../../services/alert';
import { SprayData } from '../../services/spray-data';
import { ApiService } from '../../services/api.service';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-dispatch-bookings-view',
  imports: [PaginationBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-5xl space-y-4">
      <header class="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 class="text-xl font-bold text-stone-900">Booking records</h2>
          <p class="text-sm text-stone-500">Approve requests, verify details, and assign a driver.</p>
        </div>
        <span class="text-sm text-stone-500">{{ result().total }} bookings</span>
      </header>

      <div class="flex flex-col gap-2 sm:flex-row">
        <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search grower or orchard" aria-label="Search bookings" class="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" />
        <select [value]="filterStatus()" (change)="filterStatus.set($any($event.target).value); page.set(1)" aria-label="Filter bookings" class="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">
          <option value="All">All bookings ({{ count('All') }})</option>
          <option value="ACTIVE">Upcoming ({{ count('ACTIVE') }})</option>
          <option value="COMPLETED">Completed ({{ count('COMPLETED') }})</option>
        </select>
      </div>

      <div class="space-y-3">
        @for (job of rows(); track job.id) {
          <article class="rounded-xl border border-stone-200 bg-white p-4">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h3 class="font-mono text-base font-bold text-stone-900">{{ job.bookingNumber || job.id }}</h3>
                <p class="mt-0.5 text-sm text-stone-500">Spray date: {{ job.targetDate }} · {{ job.preferredTimeSlot }}</p>
              </div>
              <span class="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">{{ job.status }}</span>
            </div>

            <div class="grid gap-3 py-3 text-sm sm:grid-cols-3">
              <div><p class="text-xs text-stone-500">Orchard and grower</p><p class="font-semibold text-stone-900">{{ job.farmName }}</p><p class="text-stone-600">{{ job.clientName }} · {{ job.phone }}</p></div>
              <div><p class="text-xs text-stone-500">Village and area</p><p class="font-medium text-stone-900">{{ job.villageName }}</p><p class="text-stone-600">{{ job.kanals }} kanals</p></div>
              <div><p class="text-xs text-stone-500">Cost and advance</p><p class="font-semibold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</p><p class="text-stone-600">Advance: {{ spray.formatInr(job.advanceAmountPaid) }}</p></div>
            </div>

            <div class="grid gap-2 border-t border-stone-100 pt-3 sm:grid-cols-2">
              <button type="button" role="switch" [attr.aria-checked]="job.isApproved" [attr.aria-label]="job.isApproved ? 'Booking approved' : 'Approve booking'" (click)="setReview(job, 'isApproved')" class="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 px-3 text-left hover:bg-stone-50">
                <span><span class="block text-xs text-stone-500">Approval</span><span class="font-semibold" [class.text-emerald-800]="job.isApproved" [class.text-stone-700]="!job.isApproved">{{ job.isApproved ? 'Approved' : 'Needs approval' }}</span></span>
                <span class="relative h-6 w-11 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isApproved"><span class="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-5]="job.isApproved"></span></span>
              </button>
              <button type="button" role="switch" [attr.aria-checked]="job.isVerified" [attr.aria-label]="job.isVerified ? 'Booking details verified' : 'Verify booking details'" (click)="setReview(job, 'isVerified')" class="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 px-3 text-left hover:bg-stone-50">
                <span><span class="block text-xs text-stone-500">Grower and orchard details</span><span class="font-semibold" [class.text-emerald-800]="job.isVerified" [class.text-stone-700]="!job.isVerified">{{ job.isVerified ? 'Verified' : 'Not verified' }}</span></span>
                <span class="relative h-6 w-11 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isVerified"><span class="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-5]="job.isVerified"></span></span>
              </button>
            </div>

            <div class="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
              <label class="text-xs text-stone-500">Assigned driver
                <select [value]="job.assignedDriverId || ''" (change)="assignDriver(job, $event)" class="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800">
                  <option value="">Choose a driver</option>
                  @for (driver of spray.availableDrivers(); track driver.id) {
                    <option [value]="driver.id" [disabled]="driver.status !== 'AVAILABLE' && driver.id !== job.assignedDriverId">{{ driver.name }}{{ driver.status === 'AVAILABLE' ? '' : ' · ' + driver.status }}</option>
                  }
                </select>
              </label>
              <a [href]="whatsappLink(job)" target="_blank" rel="noopener noreferrer" class="self-end rounded-lg bg-emerald-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800">Message grower</a>
              @if (job.assignedDriverPhone) {
                <a [href]="driverWhatsappLink(job)" target="_blank" rel="noopener noreferrer" class="self-end rounded-lg border border-stone-300 px-4 py-2.5 text-center text-sm font-semibold text-stone-700 hover:bg-stone-50">Message driver</a>
              }
              <details class="relative self-end">
                <summary class="cursor-pointer list-none rounded-lg border border-stone-300 px-4 py-2.5 text-center text-sm font-semibold text-stone-700 hover:bg-stone-50">More</summary>
                <div class="absolute right-0 z-10 mt-1 w-44 rounded-lg border border-stone-200 bg-white p-1 shadow-lg">
                  <label class="block px-3 py-2 text-xs text-stone-500">Booking progress
                    <select [value]="job.status" (change)="statusChange.emit({job, event: $event})" aria-label="Change booking status" class="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs text-stone-800">
                      <option value="Quote Pending">Quote pending</option><option value="Booking Requested & Confirmed">Confirmed</option><option value="Advance Paid & Scheduled">Advance paid</option><option value="Tankey Filling & En Route">En route</option><option value="Completed">Completed</option><option value="Invoiced & Fully Paid">Paid</option><option value="Waitlist (Capacity Full)">Waitlist</option>
                    </select>
                  </label>
                  <button type="button" (click)="voucher.emit(job)" class="block w-full rounded px-3 py-2 text-left text-sm hover:bg-stone-50">View record</button>
                  <button type="button" (click)="remove.emit(job)" class="block w-full rounded px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50">Delete booking</button>
                </div>
              </details>
            </div>
          </article>
        } @empty {
          <div class="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">No bookings found.</div>
        }
      </div>

      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20, 50]" itemLabel="bookings" selectId="dispatch-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class DispatchBookingsView {
  readonly spray = inject(SprayData);
  private api = inject(ApiService);
  private alert = inject(Alert);
  readonly statusChange = output<{ job: SprayJob; event: Event }>();
  readonly remove = output<SprayJob>();
  readonly voucher = output<SprayJob>();

  filterStatus = signal('All');
  search = signal('');
  page = signal(1);
  pageSize = signal(10);
  reloadKey = signal(0);
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filterStatus(), reloadKey: this.reloadKey() }));

  result = toSignal(toObservable(this.query).pipe(
    debounceTime(200),
    switchMap(({ reloadKey: _reloadKey, ...query }) => this.api.getBookings('ADMIN', undefined, undefined, query)),
    map(response => ({
      rows: response.bookings.map(job => this.spray.mapBackendBooking(job)),
      total: response.pagination?.total ?? response.bookings.length,
      page: response.pagination?.page ?? this.page(),
      statusCounts: response.statusCounts || {} as Record<string, number>,
    })),
    catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number> })),
  ), { initialValue: { rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number> } });

  rows = computed(() => this.result().rows);

  count(status: string): number {
    const counts = this.result().statusCounts;
    if (status === 'All') return Object.values(counts).reduce((sum, value) => sum + value, 0);
    if (status === 'COMPLETED') return (counts['COMPLETED'] || 0) + (counts['INVOICED_AND_FULLY_PAID'] || 0);
    return Object.entries(counts)
      .filter(([key]) => !['COMPLETED', 'INVOICED_AND_FULLY_PAID', 'CANCELLED'].includes(key))
      .reduce((sum, [, value]) => sum + value, 0);
  }

  async setReview(job: SprayJob, key: 'isVerified' | 'isApproved'): Promise<void> {
    try {
      const patch = key === 'isApproved' ? { isApproved: !job.isApproved } : { isVerified: !job.isVerified };
      await this.spray.updateBookingReview(job.id, patch);
      this.reloadKey.update((value) => value + 1);
      await this.spray.refreshNotifications();
      void this.alert.toast(key === 'isApproved' ? 'Approval updated. Grower notified in the app.' : 'Verification updated. Grower notified in the app.', 'success');
    } catch (error) {
      void this.alert.error('Could not update booking', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  async assignDriver(job: SprayJob, event: Event): Promise<void> {
    const driverId = (event.target as HTMLSelectElement).value;
    if (!driverId || driverId === job.assignedDriverId) return;
    try {
      await this.spray.assignDriverToJob(job.id, driverId);
      this.reloadKey.update((value) => value + 1);
      await this.spray.refreshNotifications();
      void this.alert.toast('Driver assigned. Grower notified in the app.', 'success');
    } catch (error) {
      void this.alert.error('Could not assign driver', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  whatsappLink(job: SprayJob): string {
    const phone = this.whatsappPhone(job.phone);
    const driver = job.assignedDriverName ? ` Driver: ${job.assignedDriverName}.` : '';
    const message = `G&M Agrotech booking ${job.bookingNumber || job.id}: ${job.farmName}, ${job.villageName}. Spray date: ${job.targetDate}. Status: ${job.isApproved ? 'approved' : job.status}.${driver}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  driverWhatsappLink(job: SprayJob): string {
    const phone = this.whatsappPhone(job.assignedDriverPhone || '');
    const message = `G&M Agrotech: You are assigned to booking ${job.bookingNumber || job.id} for ${job.farmName}, ${job.villageName}. Spray date: ${job.targetDate}. Please check your in-app booking details.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  private whatsappPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 10 ? `91${digits}` : digits;
  }
}
