import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SprayData } from '../../services/spray-data';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-grower-treatment-summary-view', imports: [PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4 rounded-2xl border border-stone-200 bg-white p-5"><header><h1 class="text-xl font-bold text-stone-900">Treatment Summary</h1><p class="text-sm text-stone-500">A simple summary of sprays used in your orchards.</p></header><div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[620px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Treatment</th><th class="px-4 py-3">Bookings</th><th class="px-4 py-3">Completed</th><th class="px-4 py-3">Upcoming</th><th class="px-4 py-3">Water used</th></tr></thead><tbody class="divide-y divide-stone-100">@for (item of rows(); track item.type) { <tr><td class="px-4 py-3 font-semibold text-stone-900">{{ item.type }}<span class="block text-xs font-normal text-stone-500">{{ item.chemicals }}</span></td><td class="px-4 py-3">{{ item.count }}</td><td class="px-4 py-3">{{ item.completed }}</td><td class="px-4 py-3">{{ item.upcoming }}</td><td class="px-4 py-3">{{ item.litres.toLocaleString() }} L</td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-500">No spray history yet.</td></tr> }</tbody></table></div><app-pagination-bar [totalItems]="stats().length" [currentPage]="page()" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="treatments" selectId="grower-treatment-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" /></section>
  `,
})
export class GrowerTreatmentSummaryView {
  private spray = inject(SprayData); page = signal(1); pageSize = signal(10);
  stats = computed(() => { const summary = new Map<string, {count:number; completed:number; upcoming:number; litres:number; chemicals:Set<string>}>(); for (const job of this.spray.growerBookings()) { const type = job.treatmentType || 'Spray'; const row = summary.get(type) || {count:0, completed:0, upcoming:0, litres:0, chemicals:new Set<string>()}; row.count++; if (['Completed','Invoiced & Fully Paid'].includes(job.status)) row.completed++; else if (job.status !== 'Cancelled') row.upcoming++; row.litres += (job.tankeysRequired || 0) * (job.tankeySizeLiters || 1500); if (job.chemicalProduct) row.chemicals.add(job.chemicalProduct); summary.set(type,row); } return [...summary].map(([type,row])=>({type,...row,chemicals:[...row.chemicals].join(', ')})).sort((a,b)=>b.count-a.count); });
  rows = computed(() => this.stats().slice((this.page()-1)*this.pageSize(), this.page()*this.pageSize()));
}
