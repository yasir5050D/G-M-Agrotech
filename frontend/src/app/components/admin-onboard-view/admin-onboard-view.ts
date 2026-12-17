import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';

@Component({
  selector: 'app-admin-onboard-view', imports: [ReactiveFormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="max-w-3xl space-y-4">
      <div><h2 class="text-xl font-bold text-stone-900">Add staff account</h2><p class="text-sm text-stone-500">Create a login for a staff member or driver.</p></div>
      @if (error()) { <div class="rounded-xl bg-red-50 p-3 text-sm text-red-700">{{ error() }}</div> }
      @if (success()) { <div class="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{{ success() }}</div> }
      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="space-y-1 text-sm font-medium text-stone-700">Role<select formControlName="role" class="w-full rounded-lg border border-stone-300 bg-white px-3 py-2">@for (role of roles(); track role) { <option [value]="role">{{ role }}</option> }</select></label>
          <label class="space-y-1 text-sm font-medium text-stone-700">Full name<input formControlName="name" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
          <label class="space-y-1 text-sm font-medium text-stone-700">Email / Login ID<input type="email" formControlName="email" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
          <label class="space-y-1 text-sm font-medium text-stone-700">Phone<input type="tel" formControlName="phone" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
          <label class="space-y-1 text-sm font-medium text-stone-700">Initial password<input type="password" formControlName="password" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label>
        </div>
        @if (form.controls.role.value === 'DRIVER') {
          <details class="rounded-xl border border-stone-200 p-3"><summary class="cursor-pointer text-sm font-semibold text-stone-700">Driver equipment (optional)</summary><div class="mt-3 grid gap-3 sm:grid-cols-2"><label class="space-y-1 text-sm text-stone-700">Tractor model<input formControlName="tractorModel" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label><label class="space-y-1 text-sm text-stone-700">Trolley number<input formControlName="trolleyNumber" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label><label class="space-y-1 text-sm text-stone-700 sm:col-span-2">Work area<input formControlName="assignedZone" class="w-full rounded-lg border border-stone-300 px-3 py-2" /></label></div></details>
        }
        <div class="flex justify-end"><button type="submit" [disabled]="form.invalid || creating()" class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{{ creating() ? 'Creating account…' : 'Create account' }}</button></div>
      </form>
    </section>
  `,
})
export class AdminOnboardView {
  private spray = inject(SprayData); private alert = inject(Alert);
  creating = signal(false); error = signal(''); success = signal('');
  roles = computed(() => this.spray.dynamicRoles().filter(role => !['ADMIN', 'GROWER'].includes(role.toUpperCase())));
  form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    role: new FormControl('DRIVER', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] }),
    tractorModel: new FormControl('Standard 4WD Orchard Rig', { nonNullable: true }),
    trolleyNumber: new FormControl('JK-03-TR-5541 (1,500L Tankey)', { nonNullable: true }),
    assignedZone: new FormControl('Core Service Belt (0-4 km)', { nonNullable: true })
  });
  async submit(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const val = this.form.getRawValue();
    const ok = await this.alert.confirm({ title: `Add ${val.name} as ${val.role}?`, text: `Create login access for ${val.email}?`, confirmText: 'Create account', cancelText: 'Review', icon: 'question' });
    if (!ok) return;
    this.error.set(''); this.success.set(''); this.creating.set(true);
    const result = await this.spray.adminRegisterStaff({ name: val.name.trim(), email: val.email.trim(), phone: val.phone.trim(), role: val.role.toUpperCase(), password: val.password.trim(), tractorModel: val.role === 'DRIVER' ? val.tractorModel : undefined, trolleyNumber: val.role === 'DRIVER' ? val.trolleyNumber : undefined, assignedZone: val.role === 'DRIVER' ? val.assignedZone : undefined });
    this.creating.set(false);
    if (!result.success) { this.error.set(result.error || 'Could not create account.'); return; }
    this.success.set(`Account created for ${val.name}.`); this.form.patchValue({ name: '', email: '', phone: '', password: '' });
    void this.alert.success('Account created', `${val.name} can now sign in.`);
  }
}
