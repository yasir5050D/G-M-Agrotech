import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { UserAccount } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-admin-growers-view', imports: [PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4">
      <div><h2 class="text-xl font-bold text-stone-900">Growers</h2><p class="text-sm text-stone-500">Grower accounts, orchard locations, and contact numbers.</p></div>
      <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search grower, orchard, village, or phone" class="w-full max-w-lg rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      <div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[640px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Grower</th><th class="px-4 py-3">Orchard</th><th class="px-4 py-3">Village</th><th class="px-4 py-3">Phone</th><th class="px-4 py-3 text-right">Action</th></tr></thead><tbody class="divide-y divide-stone-100">
        @for (grower of rows(); track grower.id) { <tr><td class="px-4 py-3"><strong class="block text-stone-900">{{ grower.name }}</strong><span class="text-xs text-stone-500">{{ grower.email }}</span></td><td class="px-4 py-3">{{ grower.farmName || '—' }}</td><td class="px-4 py-3">{{ grower.villageName || '—' }}</td><td class="px-4 py-3">{{ grower.phone }}</td><td class="px-4 py-3 text-right"><button type="button" (click)="remove(grower)" class="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Remove</button></td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-400">No grower accounts found.</td></tr> }
      </tbody></table></div>
      <app-pagination-bar [totalItems]="filtered().length" [currentPage]="safePage()" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="growers" selectId="admin-growers-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class AdminGrowersView {
  private spray = inject(SprayData); private alert = inject(Alert);
  search = signal(''); page = signal(1); pageSize = signal(10);
  filtered = computed(() => { const q = this.search().trim().toLowerCase(); return this.spray.getAllKnownUsers().filter(user => user.role.toUpperCase() === 'GROWER' && (!q || [user.name, user.email, user.phone, user.farmName || '', user.villageName || ''].some(value => value.toLowerCase().includes(q)))); });
  safePage = computed(() => Math.min(this.page(), Math.max(1, Math.ceil(this.filtered().length / this.pageSize()))));
  rows = computed(() => this.filtered().slice((this.safePage() - 1) * this.pageSize(), this.safePage() * this.pageSize()));
  async remove(user: UserAccount): Promise<void> {
    const ok = await this.alert.confirm({ danger: true, title: `Remove ${user.name}?`, text: `Revoke grower access for ${user.email}?`, confirmText: 'Remove account', cancelText: 'Keep account' });
    if (!ok) return;
    const result = await this.spray.adminDeleteUser(user.id);
    if (result.success) void this.alert.toast(`Removed ${user.name}`, 'info');
    else if (result.error) void this.alert.error('Cannot remove account', result.error);
  }
}
