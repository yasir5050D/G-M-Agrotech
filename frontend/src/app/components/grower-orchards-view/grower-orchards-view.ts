import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Alert } from '../../services/alert';
import { SprayData } from '../../services/spray-data';
import { AppleTreeType, GrowerOrchard } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-grower-orchards-view', imports: [ReactiveFormsModule, MatIconModule, PaginationBar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <header class="flex flex-wrap items-center justify-between gap-3"><div><h1 class="text-xl font-bold text-stone-900">My Orchards</h1><p class="text-sm text-stone-500">Save each orchard once to book sprays faster.</p></div><button type="button" (click)="showForm.set(true)" class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Add an orchard</button></header>
      <input type="search" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" placeholder="Search orchard, village, or apple variety" class="w-full max-w-lg rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm" />
      <div class="overflow-x-auto rounded-xl border border-stone-200"><table class="w-full min-w-[600px] text-left text-sm"><thead class="bg-stone-50 text-xs text-stone-500"><tr><th class="px-4 py-3">Orchard</th><th class="px-4 py-3">Village</th><th class="px-4 py-3">Area</th><th class="px-4 py-3">Trees</th><th class="px-4 py-3 text-right">Actions</th></tr></thead><tbody class="divide-y divide-stone-100">@for (orchard of rows(); track orchard.id) { <tr><td class="px-4 py-3 font-semibold text-stone-900">{{ orchard.name }}</td><td class="px-4 py-3">{{ orchard.villageName }}</td><td class="px-4 py-3">{{ orchard.areaKanals }} kanals</td><td class="px-4 py-3">{{ orchard.treeCount }}</td><td class="px-4 py-3 text-right"><button type="button" (click)="book(orchard)" class="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">Book spray</button><button type="button" (click)="remove(orchard)" [attr.aria-label]="'Remove ' + orchard.name" class="ml-2 rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700"><mat-icon class="text-base">delete</mat-icon></button></td></tr> } @empty { <tr><td colspan="5" class="p-8 text-center text-stone-500">No orchards saved yet. Add your first orchard above.</td></tr> }</tbody></table></div>
      <app-pagination-bar [totalItems]="result().total" [currentPage]="result().page" [pageSize]="pageSize()" [pageSizeOptions]="[5, 10, 20]" itemLabel="orchards" selectId="grower-orchards-page-size" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event); page.set(1)" />
    </section>
    @if (showForm()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4" role="presentation">
        <button type="button" (click)="showForm.set(false)" class="absolute inset-0 h-full w-full cursor-default" aria-label="Close add orchard dialog"></button>
        <section role="dialog" aria-modal="true" aria-labelledby="add-orchard-title" class="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
          <header class="mb-5 flex items-start justify-between gap-4 border-b border-stone-100 pb-4"><div><h2 id="add-orchard-title" class="text-lg font-bold text-stone-900">Add an orchard</h2><p class="mt-1 text-sm text-stone-500">Enter the details once to make future spray bookings faster.</p></div><button type="button" (click)="showForm.set(false)" aria-label="Close dialog" class="rounded-lg p-2 text-stone-500 hover:bg-stone-100">×</button></header>
          <form [formGroup]="form" (ngSubmit)="add()" class="grid gap-3 sm:grid-cols-2">
            <label class="space-y-1 text-sm text-stone-700">Orchard name<input formControlName="name" class="w-full rounded-lg border border-stone-300 px-3 py-2" placeholder="Upper orchard" /></label>
            <label class="space-y-1 text-sm text-stone-700">Village<input formControlName="villageName" class="w-full rounded-lg border border-stone-300 px-3 py-2" placeholder="Village name" /></label>
            <label class="space-y-1 text-sm text-stone-700">Area (kanals)<input type="number" min="0.1" step="0.1" formControlName="areaKanals" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
            <label class="space-y-1 text-sm text-stone-700">Number of trees<input type="number" min="1" formControlName="treeCount" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
            <label class="space-y-1 text-sm text-stone-700">Apple variety<input formControlName="appleVariety" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
            <label class="space-y-1 text-sm text-stone-700">Tree type<select formControlName="appleTreeType" class="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"><option value="Traditional Tall Apple Trees (Large Canopy, 25-30 ft)">Traditional tall</option><option value="Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)">Semi-dwarf</option><option value="High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)">High-density</option></select></label>
            <div class="flex items-center justify-between gap-3 pt-2 sm:col-span-2">@if (error()) { <span class="text-sm text-red-700">{{ error() }}</span> } @else { <span class="text-xs text-stone-500">All fields are required.</span> }<div class="flex gap-2"><button type="button" (click)="showForm.set(false)" class="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700">Cancel</button><button type="submit" [disabled]="form.invalid || saving()" class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ saving() ? 'Saving…' : 'Save orchard' }}</button></div></div>
          </form>
        </section>
      </div>
    }
  `,
})
export class GrowerOrchardsView {
  readonly spray = inject(SprayData); private alert = inject(Alert); private api = inject(ApiService);
  showForm = signal(false); saving = signal(false); error = signal(''); page = signal(1); pageSize = signal(10);
  refreshKey = signal(0); search = signal('');
  form = new FormGroup({ name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }), villageName: new FormControl(this.spray.currentUser()?.villageName || '', { nonNullable: true, validators: [Validators.required] }), areaKanals: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0.1)] }), treeCount: new FormControl(100, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }), appleTreeType: new FormControl<AppleTreeType>('Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', { nonNullable: true }), appleVariety: new FormControl('Red Delicious', { nonNullable: true, validators: [Validators.required] }) });
  query = computed(() => ({ page: this.page(), pageSize: this.pageSize(), search: this.search(), refresh: this.refreshKey() }));
  result = toSignal(toObservable(this.query).pipe(debounceTime(150), switchMap(({ refresh: _refresh, ...query }) => this.api.getOrchards(query)), map(response => ({ rows: response.orchards, total: response.pagination?.total ?? response.orchards.length, page: response.pagination?.page ?? this.page() })), catchError(() => of({ rows: [] as GrowerOrchard[], total: 0, page: 1 }))), { initialValue: { rows: [] as GrowerOrchard[], total: 0, page: 1 } });
  rows = computed(() => this.result().rows);
  book(orchard: GrowerOrchard): void { this.spray.openBookingModal({ orchardId: orchard.id }); }
  async add(): Promise<void> { if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; } this.saving.set(true); this.error.set(''); try { const orchard = await this.spray.createOrchard(this.form.getRawValue()); this.refreshKey.update(value => value + 1); this.form.reset({ name: '', villageName: this.spray.currentUser()?.villageName || '', areaKanals: 1, treeCount: 100, appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', appleVariety: 'Red Delicious' }); this.showForm.set(false); void this.alert.toast(`${orchard.name} saved`, 'success'); } catch (error) { this.error.set(error instanceof Error ? error.message : 'Could not save orchard.'); } finally { this.saving.set(false); } }
  async remove(orchard: GrowerOrchard): Promise<void> { const yes = await this.alert.confirm({ danger: true, title: `Remove ${orchard.name}?`, text: 'Its existing bookings will stay in your history.', confirmText: 'Remove orchard', cancelText: 'Keep it' }); if (!yes) return; try { await this.spray.deleteOrchard(orchard.id); this.refreshKey.update(value => value + 1); void this.alert.toast(`${orchard.name} removed`, 'info'); } catch (error) { void this.alert.error('Could not remove orchard', error instanceof Error ? error.message : 'Please try again.'); } }
}
