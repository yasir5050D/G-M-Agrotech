import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { ApiService } from '../../services/api.service';
import { Alert } from '../../services/alert';
import { Card3d } from '../../directives/card-3d';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-contact-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, Card3d],
  templateUrl: './contact-view.html',
  styleUrl: './contact-view.css',
})
export class ContactView {
  sprayService = inject(SprayData);
  private api = inject(ApiService);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);

  submitted = signal(false);
  lastSubmittedName = signal('');
  isSubmitting = signal(false);

  contactForm = this.fb.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.minLength(8)]],
    village: ['Keller (Main Town & Tehsil HQ)', Validators.required],
    kanals: [12],
    subject: ['Booking Inquiry', Validators.required],
    message: ['']
  });

  async onSubmit(): Promise<void> {
    if (this.contactForm.valid) {
      const name = (this.contactForm.get('name')?.value || 'Grower').trim();
      const phone = (this.contactForm.get('phone')?.value || '').trim();
      const village = (this.contactForm.get('village')?.value || 'Keller (Main Town & Tehsil HQ)').trim();
      const kanalsRaw = this.contactForm.get('kanals')?.value;
      const kanals = typeof kanalsRaw === 'number' && !Number.isNaN(kanalsRaw) ? kanalsRaw : null;
      const subject = (this.contactForm.get('subject')?.value || 'Booking Inquiry').trim();
      const message = (this.contactForm.get('message')?.value || '').trim() || null;

      const payload = { name, phone, village, kanals: kanals ?? undefined, subject, message: message || undefined };
      this.isSubmitting.set(true);
      try {
        await firstValueFrom(this.api.submitInquiry(payload));
        this.lastSubmittedName.set(name);
        this.submitted.set(true);
        this.contactForm.reset({
          name: '',
          phone: '',
          village: 'Keller (Main Town & Tehsil HQ)',
          kanals: 12,
          subject: 'Booking Inquiry',
          message: ''
        });
      } catch (error) {
        const apiError = (error as { error?: { error?: string } }).error?.error;
        void this.alert.error('Inquiry Failed', apiError || 'Could not send your inquiry. Please try again.');
      } finally {
        this.isSubmitting.set(false);
      }
    }
  }
}
