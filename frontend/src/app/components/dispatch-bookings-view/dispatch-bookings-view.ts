import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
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
          <p class="text-sm text-stone-500">Review upcoming spray requests, update status, and mark payments.</p>
        </div>
        <span class="rounded-full bg-stone-100 px-3 py-1 text-sm font-medium text-stone-600">{{ result().total }} bookings</span>
      </header>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" (click)="filterStatus.set('ACTIVE'); page.set(1)" [class]="filterStatus() === 'ACTIVE' ? 'rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white' : 'rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50'">
            Upcoming ({{ count('ACTIVE') }})
          </button>
          <button type="button" (click)="filterStatus.set('All'); page.set(1)" [class]="filterStatus() === 'All' ? 'rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white' : 'rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50'">
            All ({{ count('All') }})
          </button>
          <button type="button" (click)="filterStatus.set('COMPLETED'); page.set(1)" [class]="filterStatus() === 'COMPLETED' ? 'rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white' : 'rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50'">
            Completed ({{ count('COMPLETED') }})
          </button>
          <span class="mx-1 hidden h-4 w-px bg-stone-200 sm:inline-block" aria-hidden="true"></span>
          <button type="button" (click)="paymentFilter.set('ALL'); page.set(1)" [class]="paymentFilter() === 'ALL' ? 'rounded-full bg-stone-800 px-3.5 py-2 text-xs font-semibold text-white' : 'rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50'">
            All Payments
          </button>
          <button type="button" (click)="paymentFilter.set('PAID'); page.set(1)" [class]="paymentFilter() === 'PAID' ? 'rounded-full bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white' : 'rounded-full border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'">
            Paid
          </button>
          <button type="button" (click)="paymentFilter.set('UNPAID'); page.set(1)" [class]="paymentFilter() === 'UNPAID' ? 'rounded-full bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white' : 'rounded-full border border-rose-200 bg-rose-50/60 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100'">
            Unpaid
          </button>
        </div>
        <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search grower, orchard, or village..." aria-label="Search bookings" class="w-full sm:w-64 rounded-full border border-stone-200 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" />
      </div>

      <div class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        @for (job of rows(); track job.id) {
          <article class="flex flex-col justify-between rounded-[28px] border border-stone-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div>
              <!-- Header -->
              <header class="flex items-center gap-3">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-sm font-bold text-emerald-800">
                  {{ initials(job.clientName || job.farmName) }}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <h3 class="truncate text-lg font-bold tracking-tight text-stone-900">{{ job.farmName }}</h3>
                    @if (job.isVerified) {
                      <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fill-rule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.25 7.25a1 1 0 01-1.415 0l-3.25-3.25a1 1 0 111.414-1.42l2.543 2.544 6.543-6.544a1 1 0 011.415 0z" clip-rule="evenodd" />
                        </svg>
                        Verified
                      </span>
                    } @else if (!job.isApproved && job.status === 'Quote Pending') {
                      <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 motion-safe:animate-pulse">
                        <span class="h-1.5 w-1.5 rounded-full bg-amber-600"></span>
                        New
                      </span>
                    } @else {
                      <span class="inline-flex shrink-0 items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                        {{ job.isApproved ? 'Approved' : 'Pending' }}
                      </span>
                    }
                  </div>
                  <p class="mt-0.5 truncate text-sm text-stone-500">{{ job.clientName }} · {{ job.villageName }}</p>
                </div>
              </header>

              <!-- Segmented Tab Switcher -->
              <div class="mt-4 grid grid-cols-2 rounded-full bg-stone-100 p-1" role="tablist" aria-label="Booking card sections">
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="cardTab(job.id) === 'overview'"
                  (click)="setCardTab(job.id, 'overview')"
                  class="rounded-full py-2 text-sm transition-all"
                  [class.bg-white]="cardTab(job.id) === 'overview'"
                  [class.font-semibold]="cardTab(job.id) === 'overview'"
                  [class.text-stone-900]="cardTab(job.id) === 'overview'"
                  [class.shadow-sm]="cardTab(job.id) === 'overview'"
                  [class.font-medium]="cardTab(job.id) !== 'overview'"
                  [class.text-stone-500]="cardTab(job.id) !== 'overview'"
                  [class.hover:text-stone-700]="cardTab(job.id) !== 'overview'"
                >
                  Overview
                </button>
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="cardTab(job.id) === 'dispatch'"
                  (click)="setCardTab(job.id, 'dispatch')"
                  class="rounded-full py-2 text-sm transition-all"
                  [class.bg-white]="cardTab(job.id) === 'dispatch'"
                  [class.font-semibold]="cardTab(job.id) === 'dispatch'"
                  [class.text-stone-900]="cardTab(job.id) === 'dispatch'"
                  [class.shadow-sm]="cardTab(job.id) === 'dispatch'"
                  [class.font-medium]="cardTab(job.id) !== 'dispatch'"
                  [class.text-stone-500]="cardTab(job.id) !== 'dispatch'"
                  [class.hover:text-stone-700]="cardTab(job.id) !== 'dispatch'"
                >
                  Dispatch
                </button>
              </div>

              @if (cardTab(job.id) === 'overview') {
                <!-- Highlighted Schedule Box -->
                <section class="mt-4 rounded-2xl bg-[#EEF6EE] p-4">
                  <div class="flex items-start justify-between gap-3">
                    <p class="text-xs font-medium text-stone-600">Spray Date</p>
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" aria-hidden="true">
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </span>
                  </div>
                  <p class="mt-1 text-xl font-bold tracking-tight text-stone-900">{{ job.targetDate }}</p>
                  <p class="mt-0.5 truncate text-sm font-medium text-emerald-700">{{ job.preferredTimeSlot || job.treatmentType }}</p>
                </section>

                <!-- Key-Value Rows -->
                <dl class="mt-2 divide-y divide-stone-100 text-sm">
                  <div class="flex items-center justify-between gap-3 py-3">
                    <dt class="text-stone-500">Orchard area</dt>
                    <dd class="text-right font-semibold text-stone-900">{{ job.kanals }} kanals · {{ job.tankeysRequired }} tankeys</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 py-3">
                    <dt class="text-stone-500">Estimated cost</dt>
                    <dd class="font-semibold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 py-3">
                    <dt class="text-stone-500">Payment</dt>
                    <dd class="flex items-center gap-2 font-semibold">
                      <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" [class]="isPaid(job) ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'">
                        {{ isPaid(job) ? 'Paid' : 'Unpaid' }}
                      </span>
                      @if (job.advanceAmountPaid > 0) {
                        <span class="text-stone-900">{{ spray.formatInr(job.advanceAmountPaid) }}</span>
                      }
                    </dd>
                  </div>
                </dl>
              } @else {
                <!-- Dispatch & Admin Controls -->
                <div class="mt-4 space-y-3">
                  <div class="grid grid-cols-2 gap-2">
                    <button type="button" role="switch" [attr.aria-checked]="isPaid(job)" [attr.aria-label]="isPaid(job) ? 'Mark booking unpaid' : 'Mark booking paid'" (click)="togglePayment(job)" class="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-left transition-colors hover:bg-stone-50" [class.border-emerald-200]="isPaid(job)" [class.bg-emerald-50/40]="isPaid(job)" [class.border-stone-200]="!isPaid(job)">
                      <span class="min-w-0">
                        <span class="block text-[11px] text-stone-500">Payment</span>
                        <span class="block truncate text-xs font-semibold" [class.text-emerald-800]="isPaid(job)" [class.text-rose-700]="!isPaid(job)">{{ isPaid(job) ? 'Paid' : 'Unpaid' }}</span>
                      </span>
                      <span class="relative h-5 w-9 shrink-0 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="isPaid(job)">
                        <span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="isPaid(job)"></span>
                      </span>
                    </button>
                    <button type="button" role="switch" [attr.aria-checked]="job.isApproved" [attr.aria-label]="job.isApproved ? 'Booking approved' : 'Approve booking'" (click)="setReview(job, 'isApproved')" class="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-stone-200 px-3 text-left transition-colors hover:bg-stone-50">
                      <span class="min-w-0">
                        <span class="block text-[11px] text-stone-500">Approval</span>
                        <span class="block truncate text-xs font-semibold" [class.text-emerald-800]="job.isApproved" [class.text-amber-800]="!job.isApproved">{{ job.isApproved ? 'Approved' : 'Pending' }}</span>
                      </span>
                      <span class="relative h-5 w-9 shrink-0 rounded-full bg-stone-300 transition-colors" [class.bg-emerald-700]="job.isApproved">
                        <span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform" [class.translate-x-4]="job.isApproved"></span>
                      </span>
                    </button>
                  </div>

                  <label class="block text-xs font-medium text-stone-600">
                    Assigned driver
                    <select [value]="job.assignedDriverId || ''" (change)="assignDriver(job, $event)" class="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600">
                      <option value="">{{ job.assignedDriverName || 'Assign a driver' }}</option>
                      @for (driver of spray.availableDrivers(); track driver.id) {
                        <option [value]="driver.id" [disabled]="driver.status !== 'AVAILABLE' && driver.id !== job.assignedDriverId">{{ driver.name }}{{ driver.status === 'AVAILABLE' ? '' : ' · ' + driver.status }}</option>
                      }
                    </select>
                  </label>

                  <label class="block text-xs font-medium text-stone-600">
                    Booking progress
                    <select [value]="job.status" (change)="statusChange.emit({job, event: $event})" aria-label="Change booking status" class="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600">
                      <option value="Quote Pending">Quote pending</option>
                      <option value="Booking Requested & Confirmed">Confirmed</option>
                      <option value="Advance Paid & Scheduled">Advance paid</option>
                      <option value="Tankey Filling & En Route">En route</option>
                      <option value="Completed">Completed</option>
                      <option value="Invoiced & Fully Paid">Paid</option>
                      <option value="Waitlist (Capacity Full)">Waitlist</option>
                    </select>
                  </label>

                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-semibold">
                    <div class="flex items-center gap-3">
                      <button type="button" (click)="setReview(job, 'isVerified')" class="transition-colors" [class]="job.isVerified ? 'text-emerald-700' : 'text-stone-600 hover:text-emerald-700'">
                        {{ job.isVerified ? '✓ Verified' : 'Verify details' }}
                      </button>
                      <button type="button" (click)="voucher.emit(job)" class="text-stone-700 hover:text-emerald-700">Record</button>
                      @if (job.assignedDriverPhone) {
                        <a [href]="driverWhatsappLink(job)" target="_blank" rel="noopener noreferrer" class="text-emerald-700 hover:underline">Driver WA</a>
                      }
                    </div>
                    <button type="button" (click)="remove.emit(job)" class="text-red-600 hover:text-red-700">Delete</button>
                  </div>
                </div>
              }
            </div>

            <div>
              <!-- Bottom Pill Actions -->
              <div class="mt-5 grid grid-cols-2 gap-2.5">
                <a [href]="whatsappLink(job)" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 rounded-full bg-[#EEF6EE] px-4 py-2.5 text-sm font-semibold text-stone-900 transition-colors hover:bg-emerald-100">
                  <span>Message</span>
                  <svg class="h-4 w-4 text-stone-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </a>
                <button type="button" (click)="view(job)" class="inline-flex items-center justify-center gap-2 rounded-full bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800">
                  <span>View Details</span>
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </button>
              </div>

              <!-- Footer Caption -->
              <footer class="mt-3.5 flex items-center justify-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                <svg class="h-3.5 w-3.5 shrink-0 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span class="truncate">Booking #{{ job.bookingNumber || job.id }} · {{ job.status }}</span>
              </footer>
            </div>
          </article>
        } @empty {
          <div class="col-span-full rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">No bookings found.</div>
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

  filterStatus = signal<'All' | 'ACTIVE' | 'COMPLETED'>('ACTIVE');
  paymentFilter = signal<'ALL' | 'PAID' | 'UNPAID'>('ALL');
  search = signal('');
  page = signal(1);
  pageSize = signal(10);
  reloadKey = signal(0);
  activeJob = signal<SprayJob | null>(null);
  cardTabs = signal<Record<string, 'overview' | 'dispatch'>>({});

  constructor() {
    effect(() => {
      const preset = this.spray.adminBookingFilter();
      this.filterStatus.set(preset.status);
      this.paymentFilter.set(preset.paymentStatus);
      this.page.set(1);
    });
  }

  query = computed(() => ({
    page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filterStatus(),
    paymentStatus: this.paymentFilter() === 'ALL' ? undefined : this.paymentFilter(),
    reloadKey: this.reloadKey(),
    jobRevision: this.spray.jobs().map((job) => `${job.id}:${job.status}:${job.paymentStatus}:${job.advanceAmountPaid}:${job.assignedDriverId || ''}:${job.isApproved}:${job.isVerified}`).join('|'),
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

  cardTab(jobId: string): 'overview' | 'dispatch' {
    return this.cardTabs()[jobId] ?? 'overview';
  }

  setCardTab(jobId: string, tab: 'overview' | 'dispatch'): void {
    this.cardTabs.update((tabs) => ({ ...tabs, [jobId]: tab }));
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'GM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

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

  isPaid(job: SprayJob): boolean {
    return job.paymentStatus === 'Fully Paid in Advance (100%)' || job.advanceAmountPaid >= job.estimatedCost;
  }

  async togglePayment(job: SprayJob): Promise<void> {
    const nextPaid = !this.isPaid(job);
    const ok = await this.alert.confirm({
      title: nextPaid ? `Mark ${job.farmName} as Paid?` : `Mark ${job.farmName} as Unpaid?`,
      text: nextPaid
        ? `Confirm full payment of ${this.spray.formatInr(job.estimatedCost)} for booking #${job.bookingNumber || job.id}.`
        : `Reset payment status for booking #${job.bookingNumber || job.id} to Unpaid?`,
      confirmText: nextPaid ? 'Mark Paid' : 'Mark Unpaid',
      cancelText: 'Cancel',
      danger: !nextPaid,
    });
    if (!ok) return;

    try {
      await this.spray.updateBookingPayment(job.id, {
        paid: nextPaid,
        amountPaid: nextPaid ? job.estimatedCost : 0,
        paymentMethod: nextPaid ? (job.paymentMethod || 'UPI / Instant Bank Pay') : undefined,
      });
      this.reloadKey.update((value) => value + 1);
      await this.spray.refreshNotifications();
      void this.alert.toast(nextPaid ? 'Booking marked as Paid.' : 'Booking marked as Unpaid.', 'success');
    } catch (error) {
      void this.alert.error('Could not update payment', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  async setReview(job: SprayJob, key: 'isVerified' | 'isApproved'): Promise<void> {
    const nextValue = key === 'isApproved' ? !job.isApproved : !job.isVerified;
    const ok = await this.alert.confirm({
      title: key === 'isApproved'
        ? (nextValue ? `Approve ${job.farmName}?` : `Remove approval for ${job.farmName}?`)
        : (nextValue ? `Verify details for ${job.farmName}?` : `Remove verification for ${job.farmName}?`),
      text: key === 'isApproved'
        ? `Grower ${job.clientName} will be notified in the app.`
        : `Update orchard and booking verification for #${job.bookingNumber || job.id}?`,
      confirmText: nextValue ? (key === 'isApproved' ? 'Approve' : 'Verify') : 'Update',
      cancelText: 'Cancel',
    });
    if (!ok) return;

    try {
      const patch = key === 'isApproved' ? { isApproved: nextValue } : { isVerified: nextValue };
      await this.spray.updateBookingReview(job.id, patch);
      this.reloadKey.update((value) => value + 1);
      await this.spray.refreshNotifications();
      void this.alert.toast(key === 'isApproved' ? 'Approval updated. Grower notified in the app.' : 'Verification updated. Grower notified in the app.', 'success');
    } catch (error) {
      void this.alert.error('Could not update booking', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  async assignDriver(job: SprayJob, event: Event): Promise<void> {
    const selectEl = event.target as HTMLSelectElement;
    const driverId = selectEl.value;
    if (!driverId || driverId === job.assignedDriverId) return;
    const driver = this.spray.availableDrivers().find((d) => d.id === driverId);
    const ok = await this.alert.confirm({
      title: `Assign ${driver?.name || 'driver'}?`,
      text: `Assign ${driver?.name || 'this driver'} to ${job.farmName} (${job.villageName}) on ${job.targetDate}?`,
      confirmText: 'Assign Driver',
      cancelText: 'Cancel',
    });
    if (!ok) {
      selectEl.value = job.assignedDriverId || '';
      return;
    }

    try {
      await this.spray.assignDriverToJob(job.id, driverId);
      this.reloadKey.update((value) => value + 1);
      await this.spray.refreshNotifications();
      void this.alert.toast('Driver assigned. Grower notified in the app.', 'success');
    } catch (error) {
      selectEl.value = job.assignedDriverId || '';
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
