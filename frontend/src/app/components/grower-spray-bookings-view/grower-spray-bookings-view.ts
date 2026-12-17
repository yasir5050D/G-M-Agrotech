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
  selector: 'app-grower-spray-bookings-view', imports: [CommonModule, MatIconModule, PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4">
      <header class="flex flex-wrap items-center justify-between gap-3"><div><h1 class="text-xl font-bold text-stone-900">Spray Bookings</h1><p class="text-sm text-stone-500">Check dates, status, and payment for your spray runs.</p></div><button type="button" (click)="spray.openBookingModal()" class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Book a spray</button></header>
      <div class="flex flex-wrap gap-2"><button type="button" (click)="filter.set('ALL'); page.set(1)" [class]="filter() === 'ALL' ? activeClass : inactiveClass">All ({{ result().counts.total }})</button><button type="button" (click)="filter.set('ACTIVE'); page.set(1)" [class]="filter() === 'ACTIVE' ? activeClass : inactiveClass">Upcoming ({{ result().counts.upcoming }})</button><button type="button" (click)="filter.set('COMPLETED'); page.set(1)" [class]="filter() === 'COMPLETED' ? activeClass : inactiveClass">Completed ({{ result().counts.completed }})</button></div>
      <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search by orchard, date, or spray type" class="w-full max-w-xl rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      <div class="overflow-x-auto rounded-xl border border-stone-200 bg-white"><table class="w-full min-w-[750px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Date</th><th class="px-4 py-3">Orchard and spray</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Cost / paid</th><th class="px-4 py-3 text-right">Action</th></tr></thead><tbody class="divide-y divide-stone-100">@for (job of rows(); track job.id) { <tr><td class="px-4 py-3"><strong class="block">{{ job.targetDate }}</strong><span class="text-xs text-stone-500">{{ job.preferredTimeSlot }}</span></td><td class="px-4 py-3"><strong class="block text-stone-900">{{ job.farmName }}</strong><span class="text-xs text-stone-500">{{ job.treatmentType }}</span></td><td class="px-4 py-3"><span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">{{ job.status }}</span></td><td class="px-4 py-3">{{ spray.formatInr(job.estimatedCost) }}<span class="block text-xs text-stone-500">Paid {{ spray.formatInr(job.advanceAmountPaid) }}</span></td><td class="px-4 py-3 text-right"><button type="button" (click)="selectedJob.set(job)" class="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">Details</button>@if (canCancel(job)) { <button type="button" (click)="cancel(job)" class="ml-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Cancel</button> }</td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-500">No matching spray bookings.</td></tr> }</tbody></table></div>
      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="bookings" selectId="grower-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
    @if (selectedJob(); as job) { <div class="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4"><section class="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl"><header class="flex items-center justify-between"><div><h2 class="font-bold text-stone-900">Booking details</h2><p class="text-xs text-stone-500">{{ job.id }}</p></div><button type="button" (click)="selectedJob.set(null)" aria-label="Close details" class="rounded-lg p-2 text-stone-500 hover:bg-stone-100"><mat-icon>close</mat-icon></button></header><dl class="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-4 text-sm"><dt class="text-stone-500">Orchard</dt><dd class="text-right font-medium">{{ job.farmName }}</dd><dt class="text-stone-500">Village</dt><dd class="text-right font-medium">{{ job.villageName }}</dd><dt class="text-stone-500">Date</dt><dd class="text-right font-medium">{{ job.targetDate }}</dd><dt class="text-stone-500">Estimated cost</dt><dd class="text-right font-medium">{{ spray.formatInr(job.estimatedCost) }}</dd><dt class="text-stone-500">Advance paid</dt><dd class="text-right font-medium">{{ spray.formatInr(job.advanceAmountPaid) }}</dd></dl><button type="button" (click)="selectedJob.set(null)" class="w-full rounded-xl bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700">Close</button></section></div> }
  `,
})
export class GrowerSprayBookingsView {
  readonly spray = inject(SprayData); private alert = inject(Alert); private api = inject(ApiService);
  activeClass = 'rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white'; inactiveClass = 'rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700';
  filter = signal<'ALL'|'ACTIVE'|'COMPLETED'>('ALL'); search = signal(''); page = signal(1); pageSize = signal(10); selectedJob = signal<SprayJob | null>(null);
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filter() }));
  result = toSignal(toObservable(this.query).pipe(debounceTime(200), switchMap(query => this.api.getBookings('GROWER', undefined, undefined, query)), map(response => {
    const statusCounts = response.statusCounts || {};
    const completed = (statusCounts['COMPLETED'] || 0) + (statusCounts['INVOICED_AND_FULLY_PAID'] || 0);
    const cancelled = statusCounts['CANCELLED'] || 0;
    const total = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);
    return { rows: response.bookings.map(job => this.spray.mapBackendBooking(job)), total: response.pagination?.total ?? response.bookings.length, page: response.pagination?.page ?? this.page(), counts: { total, completed, upcoming: Math.max(0, total - completed - cancelled) } };
  }), catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1, counts: { total: 0, completed: 0, upcoming: 0 } }))), { initialValue: { rows: [] as SprayJob[], total: 0, page: 1, counts: { total: 0, completed: 0, upcoming: 0 } } });
  rows = computed(() => this.result().rows);
  canCancel(job: SprayJob): boolean { return ['Quote Pending', 'Booking Requested & Confirmed', 'Advance Paid & Scheduled'].includes(job.status); }
  async cancel(job: SprayJob): Promise<void> { const yes = await this.alert.confirm({ danger: true, title: 'Cancel this spray booking?', text: 'Contact the service team about any advance payment refund.', confirmText: 'Cancel booking', cancelText: 'Keep booking' }); if (!yes) return; try { await this.spray.cancelGrowerBooking(job.id); void this.alert.toast('Booking cancelled', 'info'); } catch (error) { void this.alert.error('Could not cancel booking', error instanceof Error ? error.message : 'Please try again.'); } }
}
