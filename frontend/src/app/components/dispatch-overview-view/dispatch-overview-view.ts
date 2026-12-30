import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap } from 'rxjs';
import { ApiService, RevenueSummary } from '../../services/api.service';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-dispatch-overview-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <!-- Clickable Revenue & Payment Cards -->
      <section aria-label="Revenue and payments" class="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          (click)="spray.openAdminBookingsWithFilter('All', 'ALL')"
          class="group rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md cursor-pointer"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-stone-500">Total Revenue (All Bookings)</p>
            <span class="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">{{ revenue().totalBookings }} bookings</span>
          </div>
          <strong class="mt-2 block text-3xl font-extrabold tracking-tight text-stone-900">{{ spray.formatInr(revenue().totalRevenueInr) }}</strong>
          <span class="mt-2 inline-block text-xs font-semibold text-stone-700 group-hover:text-stone-950">View all bookings →</span>
        </button>

        <button
          type="button"
          (click)="spray.openAdminBookingsWithFilter('All', 'PAID')"
          class="group rounded-3xl border border-emerald-200/80 bg-[#EEF6EE] p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md cursor-pointer"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-emerald-900">Total Paid</p>
            <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">{{ revenue().paidCount }} paid</span>
          </div>
          <strong class="mt-2 block text-3xl font-extrabold tracking-tight text-emerald-900">{{ spray.formatInr(revenue().totalPaidInr) }}</strong>
          <span class="mt-2 inline-block text-xs font-semibold text-emerald-800 group-hover:underline">View paid bookings →</span>
        </button>

        <button
          type="button"
          (click)="spray.openAdminBookingsWithFilter('All', 'UNPAID')"
          class="group rounded-3xl border border-rose-200/80 bg-rose-50/70 p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md cursor-pointer"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-rose-900">Total Unpaid</p>
            <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">{{ revenue().unpaidCount }} unpaid</span>
          </div>
          <strong class="mt-2 block text-3xl font-extrabold tracking-tight text-rose-900">{{ spray.formatInr(revenue().totalUnpaidInr) }}</strong>
          <span class="mt-2 inline-block text-xs font-semibold text-rose-800 group-hover:underline">View unpaid bookings →</span>
        </button>
      </section>

      <!-- Clickable Operational Status Cards -->
      <section aria-label="Operations summary" class="grid gap-4 sm:grid-cols-3">
        <button type="button" (click)="spray.openAdminBookingsWithFilter('ACTIVE', 'ALL')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md cursor-pointer">
          <p class="text-xs font-medium text-stone-500">Upcoming Bookings</p>
          <strong class="mt-1.5 block text-2xl font-extrabold tracking-tight text-stone-900">{{ spray.activeFleetJobsCount() }}</strong>
          <span class="mt-1.5 inline-block text-xs font-semibold text-emerald-700">Manage upcoming →</span>
        </button>
        <button type="button" (click)="spray.openAdminBookingsWithFilter('ACTIVE', 'ALL')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md cursor-pointer">
          <p class="text-xs font-medium text-stone-500">Need Attention</p>
          <strong class="mt-1.5 block text-2xl font-extrabold tracking-tight text-amber-700">{{ spray.pendingQuotesCount() }}</strong>
          <span class="mt-1.5 inline-block text-xs font-semibold text-amber-800">Pending approval →</span>
        </button>
        <button type="button" (click)="spray.openAdminBookingsWithFilter('COMPLETED', 'ALL')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md cursor-pointer">
          <p class="text-xs font-medium text-stone-500">Completed Runs</p>
          <strong class="mt-1.5 block text-2xl font-extrabold tracking-tight text-emerald-800">{{ spray.totalCompletedJobs() }}</strong>
          <span class="mt-1.5 inline-block text-xs font-semibold text-stone-600">View completed →</span>
        </button>
      </section>

      <section class="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-sm">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-stone-900">Upcoming 5-Day Capacity</h2>
            <p class="text-xs text-stone-500">Open tractor spray slots per day</p>
          </div>
          <button type="button" (click)="spray.openAdminBookingsWithFilter('ACTIVE', 'ALL')" class="rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800">
            Manage Bookings
          </button>
        </div>
        <div class="divide-y divide-stone-100">
          @for (day of upcomingDays(); track day.date) {
            <div class="flex items-center justify-between gap-4 py-3 text-sm">
              <span class="font-medium text-stone-800">{{ day.date }}</span>
              <div class="flex items-center gap-3">
                <div class="hidden sm:block h-2 w-28 overflow-hidden rounded-full bg-stone-100">
                  <div class="h-full rounded-full transition-all" [class]="day.remainingSlots > 0 ? 'bg-emerald-600' : 'bg-rose-500'" [style.width.%]="(day.bookedCount / day.maxCapacity) * 100"></div>
                </div>
                <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" [class]="day.remainingSlots > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'">
                  {{ day.remainingSlots }} open · {{ day.bookedCount }}/{{ day.maxCapacity }}
                </span>
              </div>
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class DispatchOverviewView {
  readonly spray = inject(SprayData);
  private api = inject(ApiService);

  upcomingDays = computed(() => this.spray.getUpcomingDatesAvailability(5));

  private jobRevision = computed(() =>
    this.spray.jobs().map((j) => `${j.id}:${j.status}:${j.paymentStatus}:${j.advanceAmountPaid}`).join('|')
  );

  private serverRevenue = toSignal(
    toObservable(this.jobRevision).pipe(
      switchMap(() => this.api.getBookings('ADMIN', undefined, undefined, { page: 1, pageSize: 1 })),
      map((res) => res.revenueSummary ?? null),
      catchError(() => of(null))
    ),
    { initialValue: null as RevenueSummary | null }
  );

  revenue = computed<RevenueSummary>(() => {
    const server = this.serverRevenue();
    if (server) return server;
    const activeJobs = this.spray.jobs().filter((j) => j.status !== 'Cancelled');
    const paidCount = activeJobs.filter(
      (j) => j.paymentStatus === 'Fully Paid in Advance (100%)' || j.advanceAmountPaid >= j.estimatedCost
    ).length;
    return {
      totalRevenueInr: this.spray.totalRevenueInr(),
      totalPaidInr: this.spray.advancePaidTotalAmount(),
      totalUnpaidInr: this.spray.totalUnpaidInr(),
      totalBookings: activeJobs.length,
      paidCount,
      unpaidCount: Math.max(0, activeJobs.length - paidCount),
    };
  });
}
