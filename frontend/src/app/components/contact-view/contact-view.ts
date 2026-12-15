import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { ApiService } from '../../services/api.service';
import { FirebaseClient } from '../../services/firebase';
import { Card3d } from '../../directives/card-3d';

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
  private firebase = inject(FirebaseClient);
  private fb = inject(FormBuilder);

  submitted = signal(false);
  lastSubmittedName = signal('');

  contactForm = this.fb.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.minLength(8)]],
    village: ['Keller (Main Town & Tehsil HQ)', Validators.required],
    kanals: [12],
    subject: ['Booking Inquiry', Validators.required],
    message: ['']
  });

  onSubmit(): void {
    if (this.contactForm.valid) {
      const name = (this.contactForm.get('name')?.value || 'Grower').trim();
      const phone = (this.contactForm.get('phone')?.value || '').trim();
      const village = (this.contactForm.get('village')?.value || 'Keller (Main Town & Tehsil HQ)').trim();
      const kanalsRaw = this.contactForm.get('kanals')?.value;
      const kanals = typeof kanalsRaw === 'number' && !Number.isNaN(kanalsRaw) ? kanalsRaw : null;
      const subject = (this.contactForm.get('subject')?.value || 'Booking Inquiry').trim();
      const message = (this.contactForm.get('message')?.value || '').trim() || null;

      const payload = { name, phone, village, kanals, subject, message };

      this.api.submitInquiry(payload).subscribe({
        error: () => {
          // Local confirmation still proceeds smoothly even if external API is offline
        }
      });

      if (this.firebase.user()) {
        void this.firebase.saveInquiry(payload).catch(() => {
          // Non-blocking cloud sync
        });
      }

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
    }
  }
}
