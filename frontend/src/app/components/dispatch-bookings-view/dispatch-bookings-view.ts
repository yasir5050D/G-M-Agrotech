import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { SprayJob } from '../../models/spray.models';
import { SprayData } from '../../services/spray-data';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-dispatch-bookings-view', imports: [MatIconModule, PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
      <header><h2 class="text-xl font-bold text-stone-900">Booking records</h2><p class="text-sm text-stone-500">{{ result().total }} orchard bookings</p></header>
      <div class="flex flex-wrap gap-2 rounded-xl bg-stone-50 p-2">@for (status of statuses; track status) { <button type="button" (click)="filterStatus.set(status); page.set(1)" [class]="filterStatus() === status ? 'rounded-lg bg-white px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm' : 'rounded-lg px-3 py-2 text-xs text-stone-600 hover:bg-white'">{{ status }} <span class="text-stone-400">{{ count(status) }}</span></button> }</div>
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search grower or booking" class="rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <select [value]="village()" (change)="village.set($any($event.target).value); page.set(1)" class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"><option value="All">All villages</option>@for (name of villages(); track name) { <option [value]="name">{{ name }}</option> }</select>
        <select [value]="treatment()" (change)="treatment.set($any($event.target).value); page.set(1)" class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"><option value="All">All spray types</option>@for (name of treatments(); track name) { <option [value]="name">{{ name }}</option> }</select>
        <select [value]="sort()" (change)="sort.set($any($event.target).value); page.set(1)" class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"><option value="date-desc">Newest date first</option><option value="date-asc">Oldest date first</option><option value="kanals-desc">Largest orchard first</option><option value="cost-desc">Highest cost first</option></select>
      </div>
      <div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[900px] text-left text-xs"><thead class="bg-stone-50 text-stone-500"><tr><th class="px-3 py-3">Booking</th><th class="px-3 py-3">Orchard and grower</th><th class="px-3 py-3">Village</th><th class="px-3 py-3">Spray and area</th><th class="px-3 py-3">Cost</th><th class="px-3 py-3 text-right">Actions</th></tr></thead><tbody class="divide-y divide-stone-100">
        @for (job of rows(); track job.id) { <tr class="hover:bg-stone-50"><td class="px-3 py-3 font-mono"><strong class="block text-stone-900">{{ job.id }}</strong><span class="text-stone-500">{{ job.targetDate }}</span></td><td class="px-3 py-3"><strong class="block text-stone-900">{{ job.farmName }}</strong><span class="text-stone-500">{{ job.clientName }} · {{ job.phone }}</span></td><td class="px-3 py-3">{{ job.villageName }}<span class="block text-stone-500">{{ job.distanceKm }} km</span></td><td class="px-3 py-3"><strong>{{ job.kanals || job.acreage * 8 }} kanals</strong><span class="block max-w-48 truncate text-stone-500" [title]="job.treatmentType">{{ job.treatmentType }}</span></td><td class="px-3 py-3"><strong class="text-stone-900">{{ spray.formatInr(job.estimatedCost) }}</strong><span class="block text-stone-500">{{ job.advanceAmountPaid ? 'Paid ' + spray.formatInr(job.advanceAmountPaid) : 'Unpaid' }}</span></td><td class="px-3 py-3 text-right"><div class="inline-flex items-center gap-1"><select [value]="job.status" (change)="statusChange.emit({job, event: $event})" aria-label="Change booking status" class="max-w-40 rounded-lg border border-stone-200 bg-white px-2 py-1"><option value="Quote Pending">Quote Pending</option><option value="Booking Requested & Confirmed">Booking Requested &amp; Confirmed</option><option value="Advance Paid & Scheduled">Advance Paid &amp; Scheduled</option><option value="Tankey Filling & En Route">Tankey Filling &amp; En Route</option><option value="Completed">Completed</option><option value="Invoiced & Fully Paid">Invoiced &amp; Fully Paid</option><option value="Waitlist (Capacity Full)">Waitlist</option></select><button type="button" (click)="voucher.emit(job)" class="rounded-lg bg-stone-100 px-2 py-1 hover:bg-stone-200">Voucher</button><button type="button" (click)="remove.emit(job)" aria-label="Delete booking" class="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-700"><mat-icon class="text-base">delete</mat-icon></button></div></td></tr> } @empty { <tr><td colspan="6" class="p-8 text-center text-stone-400">No bookings match these filters.</td></tr> }
      </tbody></table></div>
      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20, 50]" itemLabel="bookings" selectId="dispatch-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class DispatchBookingsView {
  readonly spray = inject(SprayData); private api = inject(ApiService);
  readonly statusChange = output<{ job: SprayJob; event: Event }>(); readonly remove = output<SprayJob>(); readonly voucher = output<SprayJob>();
  statuses = ['All', 'Advance Paid & Scheduled', 'Booking Requested & Confirmed', 'Tankey Filling & En Route', 'Quote Pending', 'Completed', 'Invoiced & Fully Paid', 'Waitlist (Capacity Full)'];
  filterStatus = signal('All'); search = signal(''); village = signal('All'); treatment = signal('All'); sort = signal<'date-desc'|'date-asc'|'kanals-desc'|'cost-desc'>('date-desc'); page = signal(1); pageSize = signal(10);
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filterStatus(), village: this.village(), treatment: this.treatment(), sort: this.sort() }));
  result = toSignal(toObservable(this.query).pipe(debounceTime(200), switchMap(query => this.api.getBookings('ADMIN', undefined, undefined, query)), map(response => ({ rows: response.bookings.map(job => this.spray.mapBackendBooking(job)), total: response.pagination?.total ?? response.bookings.length, page: response.pagination?.page ?? this.page(), statusCounts: response.statusCounts || {} as Record<string, number>, villages: response.filters?.villages || [], treatments: response.filters?.treatments || [] })), catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number>, villages: [] as string[], treatments: [] as string[] }))), { initialValue: { rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number>, villages: [] as string[], treatments: [] as string[] } });
  villages = computed(() => this.result().villages);
  treatments = computed(() => this.result().treatments);
  rows = computed(() => this.result().rows);
  count(status: string): number {
    const keys: Record<string, string> = { 'Advance Paid & Scheduled': 'ADVANCE_PAID_AND_SCHEDULED', 'Booking Requested & Confirmed': 'BOOKING_REQUESTED_AND_CONFIRMED', 'Tankey Filling & En Route': 'TANKEY_FILLING_AND_EN_ROUTE', 'Quote Pending': 'QUOTE_PENDING', 'Completed': 'COMPLETED', 'Invoiced & Fully Paid': 'INVOICED_AND_FULLY_PAID', 'Waitlist (Capacity Full)': 'WAITLIST_CAPACITY_FULL' };
    return status === 'All' ? this.result().total : this.result().statusCounts[keys[status]] || 0;
  }
}
