import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-dispatch-overview-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <section class="grid gap-4 sm:grid-cols-3">
        <button type="button" (click)="spray.activeTab.set('dispatch-bookings')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md">
          <p class="text-xs font-medium text-stone-500">Total Bookings</p>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-stone-900">{{ spray.jobs().length }}</strong>
          <span class="mt-2 inline-block text-xs font-semibold text-emerald-700">View bookings →</span>
        </button>
        <button type="button" (click)="spray.activeTab.set('dispatch-bookings')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md">
          <p class="text-xs font-medium text-stone-500">Need Attention</p>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-amber-700">{{ spray.pendingQuotesCount() }}</strong>
          <span class="mt-2 inline-block text-xs font-semibold text-amber-800">Pending approval</span>
        </button>
        <div class="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-sm">
          <p class="text-xs font-medium text-stone-500">Completed Runs</p>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-emerald-800">{{ spray.totalCompletedJobs() }}</strong>
          <span class="mt-2 inline-block text-xs font-medium text-stone-500">Season total</span>
        </div>
      </section>

      <section class="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-sm">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-stone-900">Upcoming 5-Day Capacity</h2>
            <p class="text-xs text-stone-500">Open tractor spray slots per day</p>
          </div>
          <button type="button" (click)="spray.activeTab.set('dispatch-bookings')" class="rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800">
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
  upcomingDays = computed(() => this.spray.getUpcomingDatesAvailability(5));
}
