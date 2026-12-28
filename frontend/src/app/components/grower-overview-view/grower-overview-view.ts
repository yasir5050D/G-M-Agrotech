import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-grower-overview-view', imports: [MatIconModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl space-y-4">
      <header class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div><h1 class="text-xl font-bold text-stone-900">Hello, {{ spray.currentUser()?.name || 'Grower' }}</h1><p class="mt-1 text-sm text-stone-500">{{ spray.currentUser()?.villageName || 'Your orchard workspace' }}</p></div>
        <button type="button" (click)="spray.openBookingModal()" class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Book a spray</button>
      </header>
      <section class="grid gap-3 sm:grid-cols-2">
        <article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-sm text-stone-500">My orchards</span><strong class="mt-1 block text-2xl text-stone-900">{{ spray.orchards().length }}</strong></article>
        <article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-sm text-stone-500">Upcoming sprays</span><strong class="mt-1 block text-2xl text-emerald-800">{{ upcoming() }}</strong></article>
      </section>
    </div>
  `,
})
export class GrowerOverviewView {
  readonly spray = inject(SprayData);
  bookings = computed(() => this.spray.growerBookings());
  upcoming = computed(() => this.bookings().filter(job => !['Completed', 'Invoiced & Fully Paid', 'Cancelled'].includes(job.status)).length);
}
