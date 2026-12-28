import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-dispatch-overview-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <section class="grid gap-3 sm:grid-cols-3">
        <article class="rounded-xl border border-stone-200 bg-white p-4">
          <p class="text-sm text-stone-500">Bookings</p>
          <strong class="mt-1 block text-2xl text-stone-900">{{ spray.jobs().length }}</strong>
        </article>
        <article class="rounded-xl border border-stone-200 bg-white p-4">
          <p class="text-sm text-stone-500">Need attention</p>
          <strong class="mt-1 block text-2xl text-amber-700">{{ spray.pendingQuotesCount() }}</strong>
        </article>
        <article class="rounded-xl border border-stone-200 bg-white p-4">
          <p class="text-sm text-stone-500">Completed</p>
          <strong class="mt-1 block text-2xl text-emerald-800">{{ spray.totalCompletedJobs() }}</strong>
        </article>
      </section>

      <section class="rounded-xl border border-stone-200 bg-white p-4">
        <h2 class="font-semibold text-stone-900">Upcoming capacity</h2>
        <p class="mb-2 text-sm text-stone-500">Open spray slots for the next five days</p>
        <div class="divide-y divide-stone-100">
          @for (day of upcomingDays(); track day.date) {
            <div class="flex items-center justify-between gap-3 py-2 text-sm">
              <span class="text-stone-700">{{ day.date }}</span>
              <span class="font-medium" [class.text-emerald-700]="day.remainingSlots > 0" [class.text-rose-700]="day.remainingSlots === 0">{{ day.remainingSlots }} open · {{ day.bookedCount }} booked</span>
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
