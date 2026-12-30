import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayJob } from '../../models/spray.models';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-grower-spray-bookings-view',
  imports: [CommonModule, MatIconModule, PaginationBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-5">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold text-stone-900">Spray Bookings</h1>
          <p class="text-sm text-stone-500">Track your spray schedule, status, and zero-fee UPI payments.</p>
        </div>
        <button type="button" (click)="spray.openBookingModal()" class="rounded-full bg-stone-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800">
          + Book a Spray
        </button>
      </header>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap gap-2">
          <button type="button" (click)="filter.set('ACTIVE'); page.set(1)" [class]="filter() === 'ACTIVE' ? activeClass : inactiveClass">Upcoming ({{ result().counts.upcoming }})</button>
          <button type="button" (click)="filter.set('ALL'); page.set(1)" [class]="filter() === 'ALL' ? activeClass : inactiveClass">All ({{ result().counts.total }})</button>
          <button type="button" (click)="filter.set('COMPLETED'); page.set(1)" [class]="filter() === 'COMPLETED' ? activeClass : inactiveClass">Completed ({{ result().counts.completed }})</button>
        </div>
        <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search orchard, date, or spray..." class="w-full sm:w-72 rounded-full border border-stone-200 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600" />
      </div>

      <div class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        @for (job of rows(); track job.id) {
          <article class="flex flex-col justify-between rounded-[28px] border border-stone-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div>
              <header class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <h3 class="truncate text-lg font-bold tracking-tight text-stone-900">{{ job.farmName }}</h3>
                    <span class="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold" [class]="isPaid(job) ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'">
                      {{ isPaid(job) ? 'Paid' : 'Unpaid' }}
                    </span>
                  </div>
                  <p class="mt-0.5 truncate text-sm text-stone-500">{{ job.villageName }} · {{ job.kanals }} kanals</p>
                </div>
                <span class="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                  {{ job.isApproved ? 'Approved' : 'Pending' }}
                </span>
              </header>

              <section class="mt-4 rounded-2xl bg-[#EEF6EE] p-4">
                <div class="flex items-start justify-between gap-3">
                  <p class="text-xs font-medium text-stone-600">Spray Date</p>
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" aria-hidden="true">
                    <mat-icon class="text-[18px]">calendar_today</mat-icon>
                  </span>
                </div>
                <p class="mt-1 text-xl font-bold tracking-tight text-stone-900">{{ job.targetDate }}</p>
                <p class="mt-0.5 truncate text-sm font-medium text-emerald-700">{{ job.preferredTimeSlot || job.treatmentType }}</p>
              </section>

              <dl class="mt-2 divide-y divide-stone-100 text-sm">
                <div class="flex items-center justify-between gap-3 py-2.5">
                  <dt class="text-stone-500">Treatment</dt>
                  <dd class="max-w-[60%] truncate text-right font-medium text-stone-900">{{ job.treatmentType }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3 py-2.5">
                  <dt class="text-stone-500">Estimated cost</dt>
                  <dd class="font-semibold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3 py-2.5">
                  <dt class="text-stone-500">Amount paid</dt>
                  <dd class="font-semibold text-emerald-700">{{ spray.formatInr(job.advanceAmountPaid) }}</dd>
                </div>
              </dl>
            </div>

            <div>
              <div class="mt-4 flex items-center justify-center gap-2.5">
                @if (!isPaid(job) && job.status !== 'Cancelled') {
                  <button
                    type="button"
                    (click)="openPayModal(job)"
                    aria-label="Pay now"
                    title="Pay now"
                    class="group inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#EEF6EE] px-4 text-sm font-semibold text-emerald-900 transition-all duration-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <mat-icon class="text-[18px] shrink-0">payments</mat-icon>
                    <span class="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-2 group-hover:max-w-[110px] group-hover:opacity-100">
                      Pay Now
                    </span>
                  </button>
                } @else if (canCancel(job)) {
                  <button
                    type="button"
                    (click)="cancel(job)"
                    aria-label="Cancel booking"
                    title="Cancel booking"
                    class="group inline-flex h-11 flex-1 items-center justify-center rounded-full bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition-all duration-200 hover:bg-rose-100 cursor-pointer"
                  >
                    <mat-icon class="text-[18px] shrink-0">cancel</mat-icon>
                    <span class="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-2 group-hover:max-w-[100px] group-hover:opacity-100">
                      Cancel
                    </span>
                  </button>
                } @else {
                  <span class="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-stone-100 px-4 text-xs font-semibold text-stone-600">
                    {{ job.paymentReceiptNumber || 'Settled' }}
                  </span>
                }
                <button
                  type="button"
                  (click)="selectedJob.set(job)"
                  aria-label="View booking details"
                  title="View booking details"
                  class="group inline-flex h-11 flex-1 items-center justify-center rounded-full bg-stone-950 px-4 text-sm font-semibold text-white transition-all duration-200 hover:bg-stone-800 cursor-pointer"
                >
                  <mat-icon class="text-[18px] shrink-0">visibility</mat-icon>
                  <span class="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-2 group-hover:max-w-[100px] group-hover:opacity-100">
                    Details
                  </span>
                </button>
              </div>
              <footer class="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                <span class="truncate">Booking #{{ job.bookingNumber || job.id }} · {{ job.status }}</span>
              </footer>
            </div>
          </article>
        } @empty {
          <div class="col-span-full rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            No matching spray bookings.
          </div>
        }
      </div>

      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[6, 12, 24]" itemLabel="bookings" selectId="grower-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>

    <!-- Booking Details Modal -->
    @if (selectedJob(); as job) {
      <div class="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-stone-950/55 p-3 sm:p-6" (click)="selectedJob.set(null)">
        <section class="my-auto flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl" (click)="$event.stopPropagation()">
          <header class="flex shrink-0 items-center justify-between border-b border-stone-100 px-5 py-4">
            <div>
              <h2 class="text-lg font-bold text-stone-900">Booking Details</h2>
              <p class="font-mono text-xs text-stone-500">#{{ job.bookingNumber || job.id }}</p>
            </div>
            <button type="button" (click)="selectedJob.set(null)" aria-label="Close details" class="rounded-full p-2 text-stone-500 hover:bg-stone-100">
              <mat-icon>close</mat-icon>
            </button>
          </header>
          <div class="overflow-y-auto p-5">
            <dl class="divide-y divide-stone-100 rounded-2xl bg-stone-50 px-4 py-1 text-sm">
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Orchard</dt><dd class="font-semibold text-stone-900">{{ job.farmName }}</dd></div>
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Village</dt><dd class="font-medium text-stone-900">{{ job.villageName }}</dd></div>
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Spray date</dt><dd class="font-medium text-stone-900">{{ job.targetDate }} · {{ job.preferredTimeSlot }}</dd></div>
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Driver</dt><dd class="font-medium text-stone-900">{{ job.assignedDriverName || 'Not assigned yet' }}</dd></div>
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Estimated cost</dt><dd class="font-bold text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</dd></div>
              <div class="flex justify-between py-2.5"><dt class="text-stone-500">Paid</dt><dd class="font-semibold text-emerald-700">{{ spray.formatInr(job.advanceAmountPaid) }}</dd></div>
              @if (job.paymentReceiptNumber) {
                <div class="flex justify-between py-2.5"><dt class="text-stone-500">Receipt / UTR</dt><dd class="font-mono text-xs font-semibold text-stone-900">{{ job.paymentReceiptNumber }}</dd></div>
              }
            </dl>
          </div>
          <div class="flex shrink-0 gap-2 border-t border-stone-100 px-5 py-4">
            @if (canCancel(job)) {
              <button type="button" (click)="cancel(job); selectedJob.set(null)" class="flex-1 rounded-full bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100">Cancel Booking</button>
            }
            <button type="button" (click)="selectedJob.set(null)" class="flex-1 rounded-full bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">Close</button>
          </div>
        </section>
      </div>
    }

    <!-- Free UPI Payment Modal -->
    @if (payJob(); as job) {
      <div class="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-stone-950/60 p-3 sm:p-6" (click)="closePayModal()">
        <section class="my-auto flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl" (click)="$event.stopPropagation()">
          <header class="flex shrink-0 items-center justify-between border-b border-stone-100 px-5 py-4">
            <div>
              <span class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">PayU &amp; UPI Checkout</span>
              <h2 class="mt-1 text-lg font-bold text-stone-900">Pay for {{ job.farmName }}</h2>
            </div>
            <button type="button" (click)="closePayModal()" aria-label="Close payment modal" class="rounded-full p-2 text-stone-500 hover:bg-stone-100">
              <mat-icon>close</mat-icon>
            </button>
          </header>

          <div class="space-y-4 overflow-y-auto p-5">
            <div class="rounded-2xl bg-[#EEF6EE] p-4 text-center">
              <p class="text-xs font-medium text-stone-600">Amount Due</p>
              <p class="mt-0.5 text-2xl font-extrabold text-stone-900">{{ spray.formatInr(amountDue(job)) }}</p>

              <button
                type="button"
                [disabled]="initiatingPayu()"
                (click)="payWithPayu(job)"
                class="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-stone-950 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
              >
                <mat-icon class="text-[18px]">lock</mat-icon>
                <span>{{ initiatingPayu() ? 'Connecting to PayU...' : 'Pay with PayU (Cards / UPI / NetBanking)' }}</span>
              </button>

              <div class="my-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                <span class="h-px flex-1 bg-emerald-200"></span>
                <span>or scan direct UPI QR</span>
                <span class="h-px flex-1 bg-emerald-200"></span>
              </div>

              <div class="flex justify-center">
                <img
                  [src]="upiQrUrl(job)"
                  alt="UPI Payment QR Code"
                  class="h-32 w-32 rounded-2xl border border-emerald-200 bg-white p-1.5 shadow-xs"
                />
              </div>
              <div class="mt-2 flex items-center justify-center gap-2">
                <code class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-800 border border-emerald-200">{{ spray.companyUpiId }}</code>
                <button type="button" (click)="copyUpiId()" class="rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800">Copy</button>
              </div>
            </div>

            <div class="space-y-1.5">
              <label for="upi-utr-input" class="block text-xs font-semibold text-stone-700">If paid via QR, enter 12-digit UPI UTR Number</label>
              <input
                id="upi-utr-input"
                type="text"
                [value]="utrInput()"
                (input)="utrInput.set($any($event.target).value)"
                placeholder="e.g. 436512894510"
                class="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div class="flex shrink-0 gap-2 border-t border-stone-100 px-5 py-4">
            <button type="button" (click)="closePayModal()" class="flex-1 rounded-full border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">Cancel</button>
            <button type="button" [disabled]="submittingUpi() || utrInput().trim().length < 6" (click)="submitUpiPayment(job)" class="flex-1 rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
              {{ submittingUpi() ? 'Saving...' : 'Submit UTR' }}
            </button>
          </div>
        </section>
      </div>
    }
  `,
})
export class GrowerSprayBookingsView {
  readonly spray = inject(SprayData);
  private alert = inject(Alert);
  private api = inject(ApiService);

  activeClass = 'rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white';
  inactiveClass = 'rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50';

  filter = signal<'ALL' | 'ACTIVE' | 'COMPLETED'>('ACTIVE');
  search = signal('');
  page = signal(1);
  pageSize = signal(12);
  reloadKey = signal(0);
  selectedJob = signal<SprayJob | null>(null);
  payJob = signal<SprayJob | null>(null);
  utrInput = signal('');
  submittingUpi = signal(false);
  initiatingPayu = signal(false);

  constructor() {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const payuState = params.get('payu');
      if (payuState === 'success') {
        const txnid = params.get('txnid') || '';
        void this.alert.toast(`PayU payment successful${txnid ? ` (Ref: ${txnid})` : ''}!`, 'success');
        window.history.replaceState({}, '', window.location.pathname);
      } else if (payuState === 'failed') {
        const reason = params.get('reason') || 'Payment was not completed.';
        void this.alert.error('PayU Payment Failed', reason);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }

  query = computed(() => ({
    page: this.page(),
    pageSize: this.pageSize(),
    search: this.search(),
    status: this.filter(),
    reloadKey: this.reloadKey(),
  }));

  result = toSignal(
    toObservable(this.query).pipe(
      debounceTime(200),
      switchMap(({ reloadKey: _rk, ...query }) => this.api.getBookings('GROWER', undefined, undefined, query)),
      map((response) => {
        const statusCounts = response.statusCounts || {};
        const completed = (statusCounts['COMPLETED'] || 0) + (statusCounts['INVOICED_AND_FULLY_PAID'] || 0);
        const cancelled = statusCounts['CANCELLED'] || 0;
        const total = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);
        return {
          rows: response.bookings.map((job) => this.spray.mapBackendBooking(job)),
          total: response.pagination?.total ?? response.bookings.length,
          page: response.pagination?.page ?? this.page(),
          counts: { total, completed, upcoming: Math.max(0, total - completed - cancelled) },
        };
      }),
      catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1, counts: { total: 0, completed: 0, upcoming: 0 } }))
    ),
    { initialValue: { rows: [] as SprayJob[], total: 0, page: 1, counts: { total: 0, completed: 0, upcoming: 0 } } }
  );

  rows = computed(() => this.result().rows);

  isPaid(job: SprayJob): boolean {
    return job.paymentStatus === 'Fully Paid in Advance (100%)' || job.advanceAmountPaid >= job.estimatedCost;
  }

  amountDue(job: SprayJob): number {
    return Math.max(0, job.estimatedCost - job.advanceAmountPaid);
  }

  upiQrUrl(job: SprayJob): string {
    const upiUrl = this.spray.buildUpiPayUrl(job, this.amountDue(job));
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUrl)}`;
  }

  openPayModal(job: SprayJob): void {
    this.utrInput.set('');
    this.payJob.set(job);
  }

  closePayModal(): void {
    this.payJob.set(null);
    this.utrInput.set('');
  }

  async payWithPayu(job: SprayJob): Promise<void> {
    this.initiatingPayu.set(true);
    try {
      const { actionUrl, params } = await this.spray.initiatePayuPayment(job.id);
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = actionUrl;
      form.style.display = 'none';
      for (const [key, value] of Object.entries(params)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (error) {
      this.initiatingPayu.set(false);
      void this.alert.error('PayU Unavailable', error instanceof Error ? error.message : 'Could not start PayU checkout.');
    }
  }

  async copyUpiId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.spray.companyUpiId);
      void this.alert.toast('UPI ID copied', 'success');
    } catch {
      void this.alert.toast(`UPI ID: ${this.spray.companyUpiId}`, 'info');
    }
  }

  async submitUpiPayment(job: SprayJob): Promise<void> {
    const utr = this.utrInput().trim();
    if (utr.length < 6) return;
    this.submittingUpi.set(true);
    try {
      await this.spray.submitGrowerUpiPayment(job.id, {
        utrNumber: utr,
        amountPaid: job.estimatedCost,
      });
      this.reloadKey.update((v) => v + 1);
      this.closePayModal();
      void this.alert.toast('UPI payment recorded! Admin will verify shortly.', 'success');
    } catch (error) {
      void this.alert.error('Could not record UPI payment', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      this.submittingUpi.set(false);
    }
  }

  canCancel(job: SprayJob): boolean {
    return ['Quote Pending', 'Booking Requested & Confirmed', 'Advance Paid & Scheduled'].includes(job.status);
  }

  async cancel(job: SprayJob): Promise<void> {
    const yes = await this.alert.confirm({
      danger: true,
      title: 'Cancel this spray booking?',
      text: 'Contact the service team about any payment refund.',
      confirmText: 'Cancel booking',
      cancelText: 'Keep booking',
    });
    if (!yes) return;
    try {
      await this.spray.cancelGrowerBooking(job.id);
      this.reloadKey.update((v) => v + 1);
      void this.alert.toast('Booking cancelled', 'info');
    } catch (error) {
      void this.alert.error('Could not cancel booking', error instanceof Error ? error.message : 'Please try again.');
    }
  }
}
