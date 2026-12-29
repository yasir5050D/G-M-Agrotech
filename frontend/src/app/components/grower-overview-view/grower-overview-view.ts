import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-grower-overview-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5">
      <header class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7">
        <div>
          <p class="text-sm font-medium text-emerald-800">Grower dashboard</p>
          <h1 class="mt-1 text-2xl font-bold text-stone-900">Hello, {{ spray.currentUser()?.name || 'Grower' }}</h1>
          <p class="mt-1 text-sm text-stone-500">{{ spray.currentUser()?.villageName || 'Manage your orchard and spray bookings here.' }}</p>
        </div>
        <button type="button" (click)="spray.openBookingModal()" class="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">
          Book a spray
        </button>
      </header>

      <section aria-label="Farm summary" class="grid gap-3 sm:grid-cols-3">
        <button type="button" (click)="spray.activeTab.set('grower-orchards')" class="rounded-xl border border-stone-200 bg-white p-4 text-left hover:border-emerald-300 hover:bg-emerald-50/30">
          <span class="text-sm text-stone-500">My orchards</span>
          <strong class="mt-1 block text-2xl text-stone-900">{{ spray.orchards().length }}</strong>
          <span class="mt-1 block text-xs font-medium text-emerald-800">View orchards</span>
        </button>
        <button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="rounded-xl border border-stone-200 bg-white p-4 text-left hover:border-emerald-300 hover:bg-emerald-50/30">
          <span class="text-sm text-stone-500">Spray bookings</span>
          <strong class="mt-1 block text-2xl text-stone-900">{{ bookings().length }}</strong>
          <span class="mt-1 block text-xs font-medium text-emerald-800">View bookings</span>
        </button>
        <button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="rounded-xl border border-stone-200 bg-white p-4 text-left hover:border-emerald-300 hover:bg-emerald-50/30">
          <span class="text-sm text-stone-500">Upcoming sprays</span>
          <strong class="mt-1 block text-2xl text-emerald-800">{{ upcoming().length }}</strong>
          <span class="mt-1 block text-xs font-medium text-emerald-800">Check schedule</span>
        </button>
      </section>

      <section class="rounded-xl border border-stone-200 bg-white p-5">
        <h2 class="font-semibold text-stone-900">Next spray</h2>
        @if (nextSpray(); as job) {
          <div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-stone-50 p-4">
            <div>
              <p class="font-semibold text-stone-900">{{ job.farmName }}</p>
              <p class="mt-1 text-sm text-stone-600">{{ job.targetDate }} · {{ job.treatmentType }}</p>
            </div>
            <span class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-700">{{ job.status }}</span>
          </div>
        } @else {
          <p class="mt-2 text-sm text-stone-500">No upcoming sprays. Book a spray when your orchard needs one.</p>
        }
      </section>
    </div>
  `,
})
export class GrowerOverviewView {
  readonly spray = inject(SprayData);
  bookings = computed(() => this.spray.growerBookings());
  upcoming = computed(() => this.bookings().filter(job => !['Completed', 'Invoiced & Fully Paid', 'Cancelled'].includes(job.status)));
  nextSpray = computed(() => [...this.upcoming()].sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0] || null);
}
