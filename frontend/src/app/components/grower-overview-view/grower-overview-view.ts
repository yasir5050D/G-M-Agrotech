import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-grower-overview-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-5">
      <header class="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-7 shadow-sm">
        <div>
          <span class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Grower Workspace</span>
          <h1 class="mt-1.5 text-2xl font-bold tracking-tight text-stone-900">Hello, {{ spray.currentUser()?.name || 'Grower' }}</h1>
          <p class="mt-0.5 text-sm text-stone-500">{{ spray.currentUser()?.villageName || 'Manage your orchards and spray bookings.' }}</p>
        </div>
        <button type="button" (click)="spray.openBookingModal()" class="rounded-full bg-stone-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">
          + Book a Spray
        </button>
      </header>

      <section aria-label="Farm summary" class="grid gap-4 sm:grid-cols-3">
        <button type="button" (click)="spray.activeTab.set('grower-orchards')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md">
          <span class="text-xs font-medium text-stone-500">My Orchards</span>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-stone-900">{{ spray.orchards().length }}</strong>
          <span class="mt-2 block text-xs font-semibold text-emerald-700">Manage orchards →</span>
        </button>
        <button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md">
          <span class="text-xs font-medium text-stone-500">Total Bookings</span>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-stone-900">{{ bookings().length }}</strong>
          <span class="mt-2 block text-xs font-semibold text-emerald-700">View all bookings →</span>
        </button>
        <button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="rounded-3xl border border-stone-200/80 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md">
          <span class="text-xs font-medium text-stone-500">Upcoming Sprays</span>
          <strong class="mt-1.5 block text-3xl font-extrabold tracking-tight text-emerald-800">{{ upcoming().length }}</strong>
          <span class="mt-2 block text-xs font-semibold text-emerald-700">Check schedule &amp; pay →</span>
        </button>
      </section>

      <section class="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-sm">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-base font-bold text-stone-900">Next Scheduled Spray</h2>
          @if (nextSpray()) {
            <button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="text-xs font-semibold text-emerald-700 hover:underline">Open bookings →</button>
          }
        </div>
        @if (nextSpray(); as job) {
          <div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#EEF6EE] p-4">
            <div>
              <p class="font-bold text-stone-900">{{ job.farmName }}</p>
              <p class="mt-0.5 text-sm text-emerald-800">{{ job.targetDate }} · {{ job.treatmentType }}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-700">{{ job.status }}</span>
              <span class="rounded-full px-3 py-1 text-xs font-semibold" [class]="job.paymentStatus === 'Fully Paid in Advance (100%)' || job.advanceAmountPaid >= job.estimatedCost ? 'bg-emerald-700 text-white' : 'bg-rose-100 text-rose-800'">
                {{ job.paymentStatus === 'Fully Paid in Advance (100%)' || job.advanceAmountPaid >= job.estimatedCost ? 'Paid' : 'Unpaid' }}
              </span>
            </div>
          </div>
        } @else {
          <p class="mt-2 text-sm text-stone-500">No upcoming sprays. Click "+ Book a Spray" when your orchard needs one.</p>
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
