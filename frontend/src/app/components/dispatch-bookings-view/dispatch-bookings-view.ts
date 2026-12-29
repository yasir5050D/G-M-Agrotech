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
          <article class="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
            <header class="flex min-w-0 items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-xs font-medium uppercase tracking-wide text-stone-500">Booking <strong class="ml-1 font-mono text-stone-900">{{ job.bookingNumber || job.id }}</strong></p>
                <h3 class="mt-2 truncate text-lg font-bold text-stone-900">{{ job.farmName }}</h3>
                <p class="mt-0.5 truncate text-sm text-stone-500">{{ job.clientName }} · {{ job.villageName }}</p>
              </div>
              @if (!job.isApproved && job.status === 'Quote Pending') {
                <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-900 motion-safe:animate-pulse">
                  <span class="h-1.5 w-1.5 rounded-full bg-amber-600"></span>New booking
                </span>
              } @else {
                <span class="max-w-28 shrink-0 rounded-full bg-stone-100 px-2.5 py-1.5 text-center text-xs font-semibold leading-tight text-stone-700">{{ job.status }}</span>
              }
            </header>

            <section class="mt-4 rounded-2xl bg-emerald-50 px-4 py-4">
              <p class="text-xs font-medium text-emerald-800">Spray date</p>
              <p class="mt-1 text-xl font-bold text-stone-900">{{ job.targetDate }}</p>
              <p class="mt-0.5 text-sm text-emerald-800">{{ job.preferredTimeSlot }}</p>
            </section>

            <dl class="mt-2 divide-y divide-stone-100 text-sm">
              <div class="flex items-center justify-between gap-3 py-2.5"><dt class="text-stone-500">Orchard area</dt><dd class="text-right font-medium text-stone-900">{{ job.kanals }} kanals · {{ job.villageName }}</dd></div>
              <div class="flex items-center justify-between gap-3 py-2.5"><dt class="text-stone-500">Estimated cost</dt><dd class="font-bold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</dd></div>
              <div class="flex items-center justify-between gap-3 py-2.5"><dt class="text-stone-500">Advance received</dt><dd class="font-medium text-stone-900">{{ spray.formatInr(job.advanceAmountPaid) }}</dd></div>
            </dl>

            <div class="space-y-3 border-t border-stone-100 bg-white p-3 sm:px-5">
              <div class="grid grid-cols-2 gap-2">
                <button type="button" role="switch" [attr.aria-checked]="job.isApproved" [attr.aria-label]="job.isApproved ? 'Booking approved' : 'Approve booking'" (click)="setReview(job, 'isApproved')" class="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-stone-200 px-3 text-left hover:bg-stone-50">
                  <span class="min-w-0"><span class="block text-xs text-stone-500">Approval</span><span class="block truncate text-sm font-semibold" [class.text-emerald-800]="job.isApproved" [class.text-amber-800]="!job.isApproved">{{ job.isApproved ? 'Approved' : 'Pending' }}</span></span>
                  <span class="relative h-5 w-9 shrink-0 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isApproved"><span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="job.isApproved"></span></span>
                </button>
                <button type="button" role="switch" [attr.aria-checked]="job.isVerified" [attr.aria-label]="job.isVerified ? 'Booking details verified' : 'Verify booking details'" (click)="setReview(job, 'isVerified')" class="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-stone-200 px-3 text-left hover:bg-stone-50">
                  <span class="min-w-0"><span class="block text-xs text-stone-500">Details</span><span class="block truncate text-sm font-semibold" [class.text-emerald-800]="job.isVerified" [class.text-stone-500]="!job.isVerified">{{ job.isVerified ? 'Verified' : 'Check' }}</span></span>
                  <span class="relative h-5 w-9 shrink-0 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isVerified"><span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="job.isVerified"></span></span>
                </button>
              </div>
              <label class="min-w-0 flex-1 text-xs font-medium text-stone-600">Driver
                <select [value]="job.assignedDriverId || ''" (change)="assignDriver(job, $event)" class="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800">
                  <option value="">{{ job.assignedDriverName || 'Assign a driver' }}</option>
                  @for (driver of spray.availableDrivers(); track driver.id) {
                    <option [value]="driver.id" [disabled]="driver.status !== 'AVAILABLE' && driver.id !== job.assignedDriverId">{{ driver.name }}{{ driver.status === 'AVAILABLE' ? '' : ' · ' + driver.status }}</option>
                  }
                </select>
              </label>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" (click)="view(job)" class="min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:border-emerald-700 hover:text-emerald-800">View</button>
                <details class="relative min-w-0">
                <summary class="flex min-h-10 cursor-pointer list-none items-center justify-center rounded-lg border border-stone-300 bg-white px-2 text-sm font-semibold text-stone-700 hover:border-emerald-700 hover:text-emerald-800">Notify</summary>
                <div class="absolute right-0 z-10 mt-1 w-48 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
                  <a [href]="whatsappLink(job)" target="_blank" rel="noopener noreferrer" class="block rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">Message grower on WhatsApp</a>
                  @if (job.assignedDriverPhone) {
                    <a [href]="driverWhatsappLink(job)" target="_blank" rel="noopener noreferrer" class="block rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">Message driver on WhatsApp</a>
                  }
                </div>
              </details>
              <details class="relative min-w-0">
                <summary class="flex min-h-10 cursor-pointer list-none items-center justify-center rounded-lg border border-stone-300 bg-white px-2 text-sm font-semibold text-stone-700 hover:border-emerald-700 hover:text-emerald-800">More</summary>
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
            </div>
          </article>
        } @empty {
          <div class="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">No bookings found.</div>
        }
      </div>

      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20, 50]" itemLabel="bookings" selectId="dispatch-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>

    @if (activeJob(); as job) {
      <div class="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-stone-950/50 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="booking-details-title" (click)="closeView()">
        <section class="my-auto max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl" (click)="$event.stopPropagation()">
          <header class="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4">
            <div><h2 id="booking-details-title" class="text-lg font-bold text-stone-900">Booking details</h2><p class="mt-1 font-mono text-sm text-stone-500">{{ job.bookingNumber || job.id }}</p></div>
            <button type="button" (click)="closeView()" aria-label="Close booking details" class="rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">Close</button>
          </header>
          <dl class="grid gap-x-5 gap-y-4 p-5 text-sm sm:grid-cols-2">
            <div><dt class="text-xs text-stone-500">Orchard</dt><dd class="mt-1 font-semibold text-stone-900">{{ job.farmName }}</dd></div>
            <div><dt class="text-xs text-stone-500">Grower</dt><dd class="mt-1 font-semibold text-stone-900">{{ job.clientName }}</dd><dd class="text-stone-600">{{ job.phone }}</dd></div>
            <div><dt class="text-xs text-stone-500">Village and area</dt><dd class="mt-1 text-stone-900">{{ job.villageName }} · {{ job.kanals }} kanals</dd></div>
            <div><dt class="text-xs text-stone-500">Spray date and time</dt><dd class="mt-1 text-stone-900">{{ job.targetDate }} · {{ job.preferredTimeSlot }}</dd></div>
            <div class="sm:col-span-2"><dt class="text-xs text-stone-500">Spray requested</dt><dd class="mt-1 text-stone-900">{{ job.treatmentType }}</dd></div>
            <div><dt class="text-xs text-stone-500">Apple variety</dt><dd class="mt-1 text-stone-900">{{ job.appleVariety }}</dd></div>
            <div><dt class="text-xs text-stone-500">Tree type and stage</dt><dd class="mt-1 text-stone-900">{{ job.appleTreeType }}</dd><dd class="text-stone-600">{{ job.appleStage }}</dd></div>
            <div><dt class="text-xs text-stone-500">Spray service</dt><dd class="mt-1 text-stone-900">{{ job.sprayServiceOption === 'operator_spray' ? 'G&M operator' : 'Grower sprays' }}</dd></div>
            <div><dt class="text-xs text-stone-500">Tankey and hose</dt><dd class="mt-1 text-stone-900">{{ job.tankeysRequired }} × {{ job.tankeySizeLiters }} L · {{ job.hosePipeLengthMeters }} m hose</dd></div>
            <div class="sm:col-span-2"><dt class="text-xs text-stone-500">Chemical</dt><dd class="mt-1 text-stone-900">{{ job.chemicalProduct }}</dd></div>
            <div><dt class="text-xs text-stone-500">Estimated cost</dt><dd class="mt-1 font-semibold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</dd></div>
            <div><dt class="text-xs text-stone-500">Advance received</dt><dd class="mt-1 font-semibold text-stone-900">{{ spray.formatInr(job.advanceAmountPaid) }}</dd></div>
            <div><dt class="text-xs text-stone-500">Payment</dt><dd class="mt-1 text-stone-900">{{ job.paymentStatus }}</dd><dd class="text-stone-600">{{ job.paymentMethod || 'No method recorded' }}</dd></div>
            <div><dt class="text-xs text-stone-500">Driver</dt><dd class="mt-1 text-stone-900">{{ job.assignedDriverName || 'Not assigned' }}</dd><dd class="text-stone-600">{{ job.assignedDriverPhone }}</dd></div>
            <div><dt class="text-xs text-stone-500">Booking status</dt><dd class="mt-1 text-stone-900">{{ job.status }}</dd></div>
            <div><dt class="text-xs text-stone-500">Review</dt><dd class="mt-1 text-stone-900">{{ job.isApproved ? 'Approved' : 'Approval pending' }} · {{ job.isVerified ? 'Details verified' : 'Details not verified' }}</dd></div>
            @if (job.notes) { <div class="sm:col-span-2"><dt class="text-xs text-stone-500">Grower note</dt><dd class="mt-1 whitespace-pre-wrap text-stone-900">{{ job.notes }}</dd></div> }
            @if (job.driverNotes) { <div class="sm:col-span-2"><dt class="text-xs text-stone-500">Driver note</dt><dd class="mt-1 whitespace-pre-wrap text-stone-900">{{ job.driverNotes }}</dd></div> }
          </dl>
        </section>
      </div>
    }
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
  activeJob = signal<SprayJob | null>(null);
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

  view(job: SprayJob): void {
    this.activeJob.set(job);
  }

  closeView(): void {
    this.activeJob.set(null);
  }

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
