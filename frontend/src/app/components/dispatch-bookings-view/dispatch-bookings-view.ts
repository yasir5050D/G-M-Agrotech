import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { SprayJob } from '../../models/spray.models';
import { SprayData } from '../../services/spray-data';
import { ApiService } from '../../services/api.service';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-dispatch-bookings-view',
  imports: [MatIconModule, PaginationBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
      <header>
        <h2 class="text-xl font-bold text-stone-900">Bookings</h2>
        <p class="text-sm text-stone-500">{{ result().total }} records</p>
      </header>

      <div class="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          [value]="search()"
          (input)="search.set($any($event.target).value); page.set(1)"
          placeholder="Search grower, orchard, village, or spray"
          aria-label="Search bookings"
          class="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <select
          [value]="filterStatus()"
          (change)="filterStatus.set($any($event.target).value); page.set(1)"
          aria-label="Filter bookings by status"
          class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
        >
          <option value="All">All bookings ({{ count('All') }})</option>
          <option value="ACTIVE">Upcoming ({{ count('ACTIVE') }})</option>
          <option value="COMPLETED">Completed ({{ count('COMPLETED') }})</option>
        </select>
      </div>

      <div class="overflow-x-auto rounded-xl border border-stone-200">
        <table class="w-full min-w-[720px] text-left text-sm">
          <thead class="bg-stone-50 text-xs text-stone-500">
            <tr><th class="px-3 py-3">Booking</th><th class="px-3 py-3">Orchard and grower</th><th class="px-3 py-3">Village</th><th class="px-3 py-3">Cost</th><th class="px-3 py-3">Status</th><th class="px-3 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody class="divide-y divide-stone-100">
            @for (job of rows(); track job.id) {
              <tr>
                <td class="px-3 py-3"><strong class="block whitespace-nowrap font-mono text-stone-900">{{ job.bookingNumber || job.id }}</strong><span class="text-xs text-stone-500">Spray date: {{ job.targetDate }}</span></td>
                <td class="px-3 py-3"><strong class="block text-stone-900">{{ job.farmName }}</strong><span class="text-xs text-stone-500">{{ job.clientName }} · {{ job.phone }}</span><span class="block max-w-56 truncate text-xs text-stone-500" [title]="job.treatmentType">{{ job.treatmentType }}</span></td>
                <td class="px-3 py-3">{{ job.villageName }}<span class="block text-xs text-stone-500">{{ job.kanals || job.acreage * 8 }} kanals</span></td>
                <td class="px-3 py-3"><strong>{{ spray.formatInr(job.estimatedCost) }}</strong><span class="block text-xs text-stone-500">Advance: {{ spray.formatInr(job.advanceAmountPaid) }}</span></td>
                <td class="px-3 py-3"><span class="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">{{ job.status }}</span></td>
                <td class="px-3 py-3 text-right">
                  <details class="relative inline-block text-left">
                    <summary class="cursor-pointer list-none rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">Actions</summary>
                    <div class="absolute right-0 z-10 mt-1 w-52 space-y-2 rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
                      <label class="block text-xs text-stone-500">Change status
                        <select [value]="job.status" (change)="statusChange.emit({job, event: $event})" aria-label="Change booking status" class="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-800">
                          <option value="Quote Pending">Quote Pending</option><option value="Booking Requested & Confirmed">Booking Requested &amp; Confirmed</option><option value="Advance Paid & Scheduled">Advance Paid &amp; Scheduled</option><option value="Tankey Filling & En Route">Tankey Filling &amp; En Route</option><option value="Completed">Completed</option><option value="Invoiced & Fully Paid">Invoiced &amp; Fully Paid</option><option value="Waitlist (Capacity Full)">Waitlist</option>
                        </select>
                      </label>
                      <button type="button" (click)="voucher.emit(job)" class="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-stone-700 hover:bg-stone-50">View record</button>
                      <button type="button" (click)="remove.emit(job)" class="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-red-700 hover:bg-red-50">Delete booking</button>
                    </div>
                  </details>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-8 text-center text-stone-500">No bookings found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20, 50]" itemLabel="bookings" selectId="dispatch-bookings-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class DispatchBookingsView {
  readonly spray = inject(SprayData);
  private api = inject(ApiService);
  readonly statusChange = output<{ job: SprayJob; event: Event }>();
  readonly remove = output<SprayJob>();
  readonly voucher = output<SprayJob>();

  filterStatus = signal('All');
  search = signal('');
  page = signal(1);
  pageSize = signal(10);
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), status: this.filterStatus() }));

  result = toSignal(toObservable(this.query).pipe(
    debounceTime(200),
    switchMap(query => this.api.getBookings('ADMIN', undefined, undefined, query)),
    map(response => ({
      rows: response.bookings.map(job => this.spray.mapBackendBooking(job)),
      total: response.pagination?.total ?? response.bookings.length,
      page: response.pagination?.page ?? this.page(),
      statusCounts: response.statusCounts || {} as Record<string, number>,
    })),
    catchError(() => of({ rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number> })),
  ), { initialValue: { rows: [] as SprayJob[], total: 0, page: 1, statusCounts: {} as Record<string, number> } });

  rows = computed(() => this.result().rows);

  count(status: string): number {
    const counts = this.result().statusCounts;
    if (status === 'All') return Object.values(counts).reduce((sum, value) => sum + value, 0);
    if (status === 'COMPLETED') return (counts['COMPLETED'] || 0) + (counts['INVOICED_AND_FULLY_PAID'] || 0);
    return Object.entries(counts)
      .filter(([key]) => !['COMPLETED', 'INVOICED_AND_FULLY_PAID', 'CANCELLED'].includes(key))
      .reduce((sum, [, value]) => sum + value, 0);
  }
}
