import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { Card3d } from '../../directives/card-3d';

@Component({
  selector: 'app-rates-view',
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, Card3d],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rates-view.html',
  styleUrl: './rates-view.css',
})
export class RatesView {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);

  isEditing = signal<boolean>(false);
  rates = this.sprayService.rateCard;

  rateForm = this.fb.group({
    ratePerLiterInr: [1.75, [Validators.required, Validators.min(0.5)]],
    ratePer1000LTankeyInr: [1750, [Validators.required, Validators.min(500)]],
    ratePer1500LTankeyInr: [2625, [Validators.required, Validators.min(700)]],
    ratePer2000LTankeyInr: [3500, [Validators.required, Validators.min(900)]],
    operatorRatePerLiterInr: [3.00, [Validators.required, Validators.min(0.5)]],
    operatorRatePer1000LTankeyInr: [3000, [Validators.required, Validators.min(500)]],
    operatorRatePer1500LTankeyInr: [4500, [Validators.required, Validators.min(700)]],
    operatorRatePer2000LTankeyInr: [6000, [Validators.required, Validators.min(900)]],
    ratePerTraditionalTreeInr: [20, [Validators.required, Validators.min(5)]],
    ratePerSemiDwarfTreeInr: [14, [Validators.required, Validators.min(5)]],
    ratePerHighDensityTreeInr: [9, [Validators.required, Validators.min(3)]],
    ratePerKanalInr: [2200, [Validators.required, Validators.min(500)]],
    pipeLabor200mInr: [150, [Validators.required, Validators.min(0)]],
    pipeLabor300mInr: [300, [Validators.required, Validators.min(0)]],
    mobilizationPerKmBeyond4Km: [120, [Validators.required, Validators.min(0)]]
  });

  onPerLiterChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (val > 0) {
      this.rateForm.patchValue({
        ratePer1000LTankeyInr: Math.round(val * 1000),
        ratePer1500LTankeyInr: Math.round(val * 1500),
        ratePer2000LTankeyInr: Math.round(val * 2000)
      });
    }
  }

  onOperatorPerLiterChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (val > 0) {
      this.rateForm.patchValue({
        operatorRatePer1000LTankeyInr: Math.round(val * 1000),
        operatorRatePer1500LTankeyInr: Math.round(val * 1500),
        operatorRatePer2000LTankeyInr: Math.round(val * 2000)
      });
    }
  }

  toggleEditMode(): void {
    const cur = !this.isEditing();
    this.isEditing.set(cur);
    if (cur) {
      const r = this.rates();
      this.rateForm.patchValue({
        ratePerLiterInr: r.ratePerLiterInr || 1.75,
        ratePer1000LTankeyInr: r.ratePer1000LTankeyInr,
        ratePer1500LTankeyInr: r.ratePer1500LTankeyInr,
        ratePer2000LTankeyInr: r.ratePer2000LTankeyInr,
        operatorRatePerLiterInr: r.operatorRatePerLiterInr || 3.00,
        operatorRatePer1000LTankeyInr: r.operatorRatePer1000LTankeyInr || 3000,
        operatorRatePer1500LTankeyInr: r.operatorRatePer1500LTankeyInr || 4500,
        operatorRatePer2000LTankeyInr: r.operatorRatePer2000LTankeyInr || 6000,
        ratePerTraditionalTreeInr: r.ratePerTraditionalTreeInr,
        ratePerSemiDwarfTreeInr: r.ratePerSemiDwarfTreeInr,
        ratePerHighDensityTreeInr: r.ratePerHighDensityTreeInr,
        ratePerKanalInr: r.ratePerKanalInr,
        pipeLabor200mInr: r.pipeLabor200mInr,
        pipeLabor300mInr: r.pipeLabor300mInr,
        mobilizationPerKmBeyond4Km: r.mobilizationPerKmBeyond4Km
      });
    }
  }

  async saveRates(): Promise<void> {
    if (this.rateForm.invalid) return;

    const ok = await this.alert.confirm({
      title: 'Publish Updated Tariff Schedule?',
      text: 'New INR rates for Self Spray, Our Person Spraying, trees, and logistics will apply immediately across quotes and grower vouchers.',
      confirmText: 'Publish Tariffs',
      cancelText: 'Review Rates',
      icon: 'question'
    });
    if (!ok) return;

    const val = this.rateForm.value;
    const current = this.rates();
    try {
      await this.sprayService.updateRateCard({
        ...current,
        ratePerLiterInr: Number(val.ratePerLiterInr) || 1.75,
        ratePer1000LTankeyInr: Number(val.ratePer1000LTankeyInr) || 1750,
        ratePer1500LTankeyInr: Number(val.ratePer1500LTankeyInr) || 2625,
        ratePer2000LTankeyInr: Number(val.ratePer2000LTankeyInr) || 3500,
        operatorRatePerLiterInr: Number(val.operatorRatePerLiterInr) || 3.00,
        operatorRatePer1000LTankeyInr: Number(val.operatorRatePer1000LTankeyInr) || 3000,
        operatorRatePer1500LTankeyInr: Number(val.operatorRatePer1500LTankeyInr) || 4500,
        operatorRatePer2000LTankeyInr: Number(val.operatorRatePer2000LTankeyInr) || 6000,
        ratePerTraditionalTreeInr: Number(val.ratePerTraditionalTreeInr) || 20,
        ratePerSemiDwarfTreeInr: Number(val.ratePerSemiDwarfTreeInr) || 14,
        ratePerHighDensityTreeInr: Number(val.ratePerHighDensityTreeInr) || 9,
        ratePerKanalInr: Number(val.ratePerKanalInr) || 2200,
        pipeLabor200mInr: Number(val.pipeLabor200mInr) || 150,
        pipeLabor300mInr: Number(val.pipeLabor300mInr) || 300,
        mobilizationPerKmBeyond4Km: Number(val.mobilizationPerKmBeyond4Km) || 120
      });
      this.isEditing.set(false);
      await this.alert.success('Tariff Schedule Updated', 'All standard INR unit prices have been published.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save tariff rates.';
      await this.alert.error('Rate Update Failed', message);
    }
  }
}
