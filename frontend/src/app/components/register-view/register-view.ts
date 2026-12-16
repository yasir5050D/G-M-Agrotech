import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';

@Component({
  selector: 'app-register-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './register-view.html',
  styleUrl: './register-view.css',
})
export class RegisterView {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);

  errorMessage = signal('');
  isSubmitting = signal(false);

  growerForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.minLength(7)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    villageName: ['Keller (Main Town & Tehsil HQ)', Validators.required],
    farmName: ['']
  });

  async onSubmit(): Promise<void> {
    if (this.growerForm.invalid) {
      this.growerForm.markAllAsTouched();
      return;
    }

    this.errorMessage.set('');
    this.isSubmitting.set(true);

    const f = this.growerForm.value;

    const res = await this.sprayService.registerGrower({
      name: (f.name || '').trim(),
      email: (f.email || '').trim(),
      phone: (f.phone || '').trim(),
      password: (f.password || '').trim(),
      villageName: f.villageName || 'Keller (Main Town & Tehsil HQ)',
      farmName: (f.farmName || '').trim() || undefined
    });

    this.isSubmitting.set(false);

    if (!res.success && res.error) {
      this.errorMessage.set(res.error);
      void this.alert.toast(res.error, 'error');
    } else if (res.success) {
      void this.alert.success(
        'Orchard Account Registered',
        `Welcome ${res.user?.name || 'Grower'}! Your orchard account is active and ready to schedule spray runs.`
      );
    }
  }
}
