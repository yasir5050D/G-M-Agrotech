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
    <section class="mx-auto w-full max-w-none space-y-5">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold text-stone-900">Bookings</h2>
          <p class="text-sm text-stone-500">Review new requests and manage spray runs.</p>
        </div>
        <span class="rounded-full bg-stone-100 px-3 py-1 text-sm font-medium text-stone-600">{{ result().total }} bookings</span>
      </header>

      <div class="flex flex-col gap-2 sm:flex-row">
        <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search grower or orchard" aria-label="Search bookings" class="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" />
        <select [value]="filterStatus()" (change)="filterStatus.set($any($event.target).value); page.set(1)" aria-label="Filter bookings" class="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">
          <option value="All">All bookings ({{ count('All') }})</option>
          <option value="ACTIVE">Upcoming ({{ count('ACTIVE') }})</option>
          <option value="COMPLETED">Completed ({{ count('COMPLETED') }})</option>
        </select>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (job of rows(); track job.id) {
          <article class="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition-shadow hover:shadow-md">
            <header class="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 bg-stone-50/80 px-4 py-3 sm:px-5">
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="text-xs font-medium uppercase tracking-wide text-stone-500">Booking</span>
                <strong class="font-mono text-sm text-stone-900">{{ job.bookingNumber || job.id }}</strong>
                @if (!job.isApproved && job.status === 'Quote Pending') {
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 motion-safe:animate-pulse">
                    <span class="h-1.5 w-1.5 rounded-full bg-amber-600"></span>New booking
                  </span>
                }
                <span class="w-full text-xs text-stone-500">Spray date: {{ job.targetDate }} · {{ job.preferredTimeSlot }}</span>
              </div>
              <span class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-700 ring-1 ring-stone-200">{{ job.status }}</span>
            </header>

            <div class="space-y-3 p-4 sm:p-5">
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase tracking-wide text-stone-500">Orchard</p>
                <h3 class="mt-1 truncate text-lg font-bold text-stone-900">{{ job.farmName }}</h3>
                <p class="mt-1 text-sm text-stone-600">{{ job.clientName }} <span class="px-1 text-stone-300">·</span> {{ job.phone }}</p>
                <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
                  <span>{{ job.villageName }}</span><span>{{ job.kanals }} kanals</span>
                </div>
                <p class="mt-3 line-clamp-2 text-sm text-stone-700" [title]="job.treatmentType">{{ job.treatmentType }}</p>
              </div>
              <aside class="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/70 px-4 py-3">
                <div><p class="text-xs font-medium text-stone-500">Estimated cost</p><strong class="mt-0.5 block text-xl text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</strong></div>
                <p class="text-right text-xs text-stone-600">Advance received<br /><strong class="text-sm text-stone-800">{{ spray.formatInr(job.advanceAmountPaid) }}</strong></p>
              </aside>
            </div>

            <div class="grid gap-2 border-t border-stone-100 bg-white px-4 py-3 sm:grid-cols-2 sm:px-5">
              <button type="button" role="switch" [attr.aria-checked]="job.isApproved" [attr.aria-label]="job.isApproved ? 'Booking approved' : 'Approve booking'" (click)="setReview(job, 'isApproved')" class="flex min-h-10 items-center justify-between rounded-lg px-2 text-left hover:bg-stone-50">
                <span class="text-sm"><span class="text-stone-600">Approval</span><span class="mx-2 font-semibold" [class.text-emerald-800]="job.isApproved" [class.text-amber-800]="!job.isApproved">{{ job.isApproved ? 'Approved' : 'Pending' }}</span></span>
                <span class="relative h-5 w-9 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isApproved"><span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="job.isApproved"></span></span>
              </button>
              <button type="button" role="switch" [attr.aria-checked]="job.isVerified" [attr.aria-label]="job.isVerified ? 'Booking details verified' : 'Verify booking details'" (click)="setReview(job, 'isVerified')" class="flex min-h-10 items-center justify-between rounded-lg px-2 text-left hover:bg-stone-50">
                <span class="text-sm"><span class="text-stone-600">Details</span><span class="mx-2 font-semibold" [class.text-emerald-800]="job.isVerified" [class.text-stone-500]="!job.isVerified">{{ job.isVerified ? 'Verified' : 'Not verified' }}</span></span>
                <span class="relative h-5 w-9 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isVerified"><span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="job.isVerified"></span></span>
              </button>
            </div>

            <div class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2 border-t border-stone-100 bg-stone-50/50 p-3 sm:px-5">
              <label class="min-w-0 flex-1 text-xs font-medium text-stone-600">Driver
                <select [value]="job.assignedDriverId || ''" (change)="assignDriver(job, $event)" class="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800">
                  <option value="">{{ job.assignedDriverName || 'Assign a driver' }}</option>
                  @for (driver of spray.availableDrivers(); track driver.id) {
                    <option [value]="driver.id" [disabled]="driver.status !== 'AVAILABLE' && driver.id !== job.assignedDriverId">{{ driver.name }}{{ driver.status === 'AVAILABLE' ? '' : ' · ' + driver.status }}</option>
                  }
                </select>
              </label>
              <details class="relative">
                <summary class="cursor-pointer list-none rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-stone-700 hover:bg-stone-50">Notify</summary>
                <div class="absolute right-0 z-10 mt-1 w-48 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
                  <a [href]="whatsappLink(job)" target="_blank" rel="noopener noreferrer" class="block rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">Message grower on WhatsApp</a>
                  @if (job.assignedDriverPhone) {
                    <a [href]="driverWhatsappLink(job)" target="_blank" rel="noopener noreferrer" class="block rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">Message driver on WhatsApp</a>
                  }
                </div>
              </details>
              <details class="relative">
                <summary class="cursor-pointer list-none rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-stone-700 hover:bg-stone-50">More</summary>
                <div class="absolute right-0 z-10 mt-1 w-48 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
                  <label class="block px-3 py-2 text-xs text-stone-500">Booking progress
                    <select [value]="job.status" (change)="statusChange.emit({job, event: $event})" aria-label="Change booking status" class="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs text-stone-800">
                      <option value="Quote Pending">Quote pending</option><option value="Booking Requested & Confirmed">Confirmed</option><option value="Advance Paid & Scheduled">Advance paid</option><option value="Tankey Filling & En Route">En route</option><option value="Completed">Completed</option><option value="Invoiced & Fully Paid">Paid</option><option value="Waitlist (Capacity Full)">Waitlist</option>
                    </select>
                  </label>
                  <button type="button" (click)="voucher.emit(job)" class="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-50">View record</button>
                  <button type="button" (click)="remove.emit(job)" class="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50">Delete booking</button>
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
  query = computed(() => ({
    page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filterStatus(),
    reloadKey: this.reloadKey(),
    jobRevision: this.spray.jobs().map((job) => `${job.id}:${job.status}:${job.assignedDriverId || ''}:${job.isApproved}:${job.isVerified}`).join('|'),
  }));

  result = toSignal(toObservable(this.query).pipe(
    debounceTime(200),
    switchMap(({ reloadKey: _reloadKey, jobRevision: _jobRevision, ...query }) => this.api.getBookings('ADMIN', undefined, undefined, query)),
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
