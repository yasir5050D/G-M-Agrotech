import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { AgronomistAdvisorResponse } from '../../models/spray.models';

@Component({
  selector: 'app-advisor-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  templateUrl: './advisor-view.html',
  styleUrl: './advisor-view.css',
})
export class AdvisorView {
  sprayService = inject(SprayData);

  loading = signal(false);
  adviceResult = signal<AgronomistAdvisorResponse | null>(null);
  errorMessage = signal('');

  advisorForm = new FormGroup({
    crop: new FormControl('Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', { nonNullable: true, validators: [Validators.required] }),
    targetPest: new FormControl('Apple Scab (Venturia inaequalis) & Black Rot', { nonNullable: true, validators: [Validators.required] }),
    chemicals: new FormControl('Mancozeb 75% WP (250g/100L) + Hexaconazole (50ml/100L)', { nonNullable: true }),
    applicationMethod: new FormControl('Tractor Trolley Tankey (HTP 35 Bar + 200m Hose)', { nonNullable: true }),
    acreage: new FormControl(14, { nonNullable: true, validators: [Validators.min(1)] })
  });

  async consultAdvisor(): Promise<void> {
    if (this.advisorForm.invalid) return;
    this.loading.set(true);
    this.errorMessage.set('');

    const val = this.advisorForm.value;
    try {
      const res = await this.sprayService.queryAgronomist({
        crop: val.crop || 'Apple Orchard',
        targetPest: val.targetPest || 'Apple Scab',
        chemicals: val.chemicals || '',
        applicationMethod: val.applicationMethod || 'Tractor tankey sprayer',
        acreage: val.acreage || 1
      });
      this.adviceResult.set(res);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Agronomist service is unavailable.');
    } finally {
      this.loading.set(false);
    }
  }

  loadScenario(crop: string, pest: string, chem: string, method: string, ac: number): void {
    this.advisorForm.setValue({
      crop,
      targetPest: pest,
      chemicals: chem,
      applicationMethod: method,
      acreage: ac
    });
    this.consultAdvisor();
  }
}
