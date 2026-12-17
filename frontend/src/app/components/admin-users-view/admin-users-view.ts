import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { UserAccount } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-admin-users-view',
  imports: [MatIconModule, PaginationBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4">
      <div><h2 class="text-xl font-bold text-stone-900">Users &amp; Staff</h2><p class="text-sm text-stone-500">Manage staff access and account details.</p></div>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="relative flex-1"><mat-icon class="absolute left-3 top-2.5 text-stone-400 text-sm">search</mat-icon><input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search name, email, phone, or role" class="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
        <select [value]="roleFilter()" (change)="roleFilter.set($any($event.target).value); page.set(1)" class="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"><option value="ALL">All staff roles</option>@for (role of roles(); track role) { @if (role !== 'GROWER') { <option [value]="role">{{ role }}</option> } }</select>
      </div>
      <div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[700px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Name and email</th><th class="px-4 py-3">Role</th><th class="px-4 py-3">Phone</th><th class="px-4 py-3">Orchard / equipment</th><th class="px-4 py-3 text-right">Action</th></tr></thead><tbody class="divide-y divide-stone-100">
        @for (user of rows(); track user.id) { <tr><td class="px-4 py-3"><strong class="block text-stone-900">{{ user.name }}</strong><span class="text-xs text-stone-500">{{ user.email }}</span></td><td class="px-4 py-3">{{ user.role }}</td><td class="px-4 py-3">{{ user.phone }}</td><td class="px-4 py-3 text-xs text-stone-600">{{ user.farmName || user.tractorModel || '—' }}<span class="block text-stone-400">{{ user.villageName || user.trolleyNumber || '' }}</span></td><td class="px-4 py-3 text-right">@if (canRemove(user)) { <button type="button" (click)="remove(user)" class="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Remove</button> } @else { <span class="text-xs text-stone-400">System</span> }</td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-400">No staff accounts found.</td></tr> }
      </tbody></table></div>
      <app-pagination-bar [totalItems]="filtered().length" [currentPage]="safePage()" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="staff accounts" selectId="admin-users-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class AdminUsersView {
  private spray = inject(SprayData);
  private alert = inject(Alert);
  search = signal(''); roleFilter = signal('ALL'); page = signal(1); pageSize = signal(10);
  roles = computed(() => this.spray.dynamicRoles().map(role => role.toUpperCase()));
  filtered = computed(() => {
    const q = this.search().trim().toLowerCase(); const role = this.roleFilter();
    return this.spray.getAllKnownUsers().filter(user => user.role.toUpperCase() !== 'GROWER' && (role === 'ALL' || user.role.toUpperCase() === role) && (!q || [user.name, user.email, user.phone, user.role, user.farmName || '', user.villageName || ''].some(value => value.toLowerCase().includes(q))));
  });
  safePage = computed(() => Math.min(this.page(), Math.max(1, Math.ceil(this.filtered().length / this.pageSize()))));
  rows = computed(() => this.filtered().slice((this.safePage() - 1) * this.pageSize(), this.safePage() * this.pageSize()));
  canRemove(user: UserAccount): boolean { return user.id.startsWith('USR-NEW-') || (user.id.startsWith('USR-') && user.role !== 'ADMIN'); }
  async remove(user: UserAccount): Promise<void> {
    const ok = await this.alert.confirm({ danger: true, title: `Remove ${user.name}?`, text: `Revoke access for ${user.email}?`, confirmText: 'Remove account', cancelText: 'Keep account' });
    if (!ok) return;
    const result = await this.spray.adminDeleteUser(user.id);
    if (result.success) void this.alert.toast(`Removed ${user.name}`, 'info');
    else if (result.error) void this.alert.error('Cannot remove account', result.error);
  }
}
