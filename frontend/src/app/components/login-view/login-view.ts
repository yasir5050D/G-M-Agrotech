import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';

@Component({
  selector: 'app-login-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './login-view.html',
  styleUrl: './login-view.css',
})
export class LoginView {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);

  errorMessage = signal('');
  showPassword = signal(false);
  isLoading = signal(false);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    const email = (this.loginForm.get('email')?.value || '').trim();
    const pass = (this.loginForm.get('password')?.value || '').trim();

    const res = await this.sprayService.login(email, pass);
    this.isLoading.set(false);

    if (!res.success && res.error) {
      this.errorMessage.set(res.error);
      void this.alert.toast(res.error, 'error');
    } else if (res.success) {
      const userName = this.sprayService.currentUser()?.name || 'User';
      void this.alert.toast(`Welcome back, ${userName}`, 'success');
    }
  }
}
