import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-grower-treatment-summary-view', imports: [PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4 rounded-2xl border border-stone-200 bg-white p-5"><header><h1 class="text-xl font-bold text-stone-900">Treatment Summary</h1><p class="text-sm text-stone-500">A simple summary of sprays used in your orchards.</p></header><input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search treatment or chemical" class="w-full max-w-lg rounded-xl border border-stone-300 px-3 py-2 text-sm" /><div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[620px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Treatment</th><th class="px-4 py-3">Bookings</th><th class="px-4 py-3">Completed</th><th class="px-4 py-3">Upcoming</th><th class="px-4 py-3">Water used</th></tr></thead><tbody class="divide-y divide-stone-100">@for (item of rows(); track item.type) { <tr><td class="px-4 py-3 font-semibold text-stone-900">{{ item.type }}<span class="block text-xs font-normal text-stone-500">{{ item.chemicals }}</span></td><td class="px-4 py-3">{{ item.count }}</td><td class="px-4 py-3">{{ item.completed }}</td><td class="px-4 py-3">{{ item.upcoming }}</td><td class="px-4 py-3">{{ item.litres.toLocaleString() }} L</td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-500">No spray history yet.</td></tr> }</tbody></table></div><app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="treatments" selectId="grower-treatment-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" /></section>
  `,
})
export class GrowerTreatmentSummaryView {
  private api = inject(ApiService); page = signal(1); pageSize = signal(10); search = signal('');
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search() }));
  result = toSignal(toObservable(this.query).pipe(debounceTime(150), switchMap(query => this.api.getGrowerTreatmentSummary(query)), map(response => ({ rows: response.rows, total: response.pagination?.total ?? response.rows.length, page: response.pagination?.page ?? this.page() })), catchError(() => of({ rows: [] as Array<{ type: string; count: number; completed: number; upcoming: number; litres: number; chemicals: string }>, total: 0, page: 1 }))), { initialValue: { rows: [] as Array<{ type: string; count: number; completed: number; upcoming: number; litres: number; chemicals: string }>, total: 0, page: 1 } });
  rows = computed(() => this.result().rows);
}
