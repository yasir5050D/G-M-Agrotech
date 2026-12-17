import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { Alert } from '../../services/alert';
import { SprayData } from '../../services/spray-data';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-admin-roles-view', imports: [PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4">
      <div><h2 class="text-xl font-bold text-stone-900">Roles</h2><p class="text-sm text-stone-500">Review role access and add a role when your team needs one.</p></div>
      <div class="flex flex-col gap-2 sm:flex-row"><input #roleInput type="text" [value]="draft()" (input)="draft.set($any($event.target).value)" (keydown.enter)="addRole()" placeholder="New role name" class="w-full max-w-md rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500" /><button type="button" (click)="addRole()" [disabled]="!draft().trim()" class="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Add role</button></div>
      @if (error()) { <p class="text-sm text-red-700">{{ error() }}</p> }
      <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search roles" class="w-full max-w-md rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      <div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Role name</th><th class="px-4 py-3">Accounts</th></tr></thead><tbody class="divide-y divide-stone-100">
        @for (role of rows(); track role) { <tr><td class="px-4 py-3 font-semibold text-stone-900">{{ role }}</td><td class="px-4 py-3 text-stone-600">{{ countUsers(role) }}</td></tr> } @empty { <tr><td colspan="2" class="p-8 text-center text-stone-400">No roles found.</td></tr> }
      </tbody></table></div>
      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="roles" selectId="admin-roles-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
  `,
})
export class AdminRolesView {
  private spray = inject(SprayData); private alert = inject(Alert); private api = inject(ApiService);
  search = signal(''); draft = signal(''); error = signal(''); page = signal(1); pageSize = signal(10);
  refreshKey = signal(0);
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), refresh: this.refreshKey() }));
  result = toSignal(toObservable(this.query).pipe(debounceTime(150), switchMap(({ refresh: _refresh, ...query }) => this.api.getRoles(query)), map(response => ({ rows: response.roles, total: response.pagination?.total ?? response.roles.length, page: response.pagination?.page ?? this.page(), counts: response.roleCounts || {} })), catchError(() => of({ rows: [] as string[], total: 0, page: 1, counts: {} as Record<string, number> }))), { initialValue: { rows: [] as string[], total: 0, page: 1, counts: {} as Record<string, number> } });
  rows = computed(() => this.result().rows);
  countUsers(role: string): number { return this.result().counts[role.toUpperCase()] || 0; }
  async addRole(): Promise<void> {
    const role = this.draft().trim().toUpperCase();
    if (!role) return;
    const result = await this.spray.addDynamicRole(role);
    if (!result.success) { this.error.set(result.error || 'Could not add role.'); return; }
    this.error.set(''); this.draft.set(''); this.refreshKey.update(value => value + 1); void this.alert.toast(`Role ${role} added`, 'success');
  }
}
