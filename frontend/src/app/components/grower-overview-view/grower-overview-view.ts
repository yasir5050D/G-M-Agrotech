import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';

@Component({
  selector: 'app-grower-overview-view', imports: [MatIconModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <header class="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><p class="text-xs font-semibold uppercase tracking-wide text-emerald-800">Grower Home</p><h1 class="mt-1 text-2xl font-bold text-stone-900">Hello, {{ spray.currentUser()?.name || 'Grower' }}</h1><p class="mt-1 text-sm text-stone-500">{{ spray.currentUser()?.villageName || 'Your orchard workspace' }}</p><button type="button" (click)="spray.openBookingModal()" class="mt-4 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Book a spray</button></header>
      <section class="grid grid-cols-2 gap-3 lg:grid-cols-4"><article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-xs text-stone-500">My orchards</span><strong class="mt-1 block text-xl text-stone-900">{{ spray.orchards().length }}</strong></article><article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-xs text-stone-500">Spray bookings</span><strong class="mt-1 block text-xl text-stone-900">{{ bookings().length }}</strong></article><article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-xs text-stone-500">Upcoming runs</span><strong class="mt-1 block text-xl text-emerald-800">{{ upcoming() }}</strong></article><article class="rounded-xl border border-stone-200 bg-white p-4"><span class="text-xs text-stone-500">Completed runs</span><strong class="mt-1 block text-xl text-stone-900">{{ completed() }}</strong></article></section>
      <section class="rounded-xl border border-stone-200 bg-white p-5"><h2 class="font-bold text-stone-900">Quick help</h2><p class="mt-1 text-sm text-stone-600">Use the side menu to manage orchards, check spray bookings, or review past treatments.</p><div class="mt-4 flex flex-wrap gap-2"><button type="button" (click)="spray.activeTab.set('grower-orchards')" class="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">My orchards</button><button type="button" (click)="spray.activeTab.set('grower-spray-bookings')" class="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">Spray bookings</button></div></section>
    </div>
  `,
})
export class GrowerOverviewView {
  readonly spray = inject(SprayData);
  bookings = computed(() => this.spray.growerBookings());
  upcoming = computed(() => this.bookings().filter(job => !['Completed', 'Invoiced & Fully Paid', 'Cancelled'].includes(job.status)).length);
  completed = computed(() => this.bookings().filter(job => ['Completed', 'Invoiced & Fully Paid'].includes(job.status)).length);
}
