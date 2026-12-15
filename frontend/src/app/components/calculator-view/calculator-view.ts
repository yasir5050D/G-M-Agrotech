import { ChangeDetectionStrategy, Component, inject, computed } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { AppleTreeType } from '../../models/spray.models';

interface AppleChemicalPreset {
  name: string;
  defaultDosePer100L: number;
  unit: 'grams' | 'ml' | 'kg' | 'liters';
  stage: string;
  target: string;
}

const APPLE_CHEMICAL_PRESETS: AppleChemicalPreset[] = [
  { name: 'Mancozeb 75% WP (Dithane M-45)', defaultDosePer100L: 250, unit: 'grams', stage: 'Pink Bud / Petal Fall', target: 'Apple Scab & Black Rot' },
  { name: 'Captan 50% WP', defaultDosePer100L: 200, unit: 'grams', stage: 'Foliar Wash', target: 'Scab Protective Barrier' },
  { name: 'Horticultural Mineral Oil (Tree Wash)', defaultDosePer100L: 2000, unit: 'ml', stage: 'Dormant Stage', target: 'San Jose Scale & Mite Eggs' },
  { name: 'Luna Sensation (Fluopyram + Trifloxystrobin)', defaultDosePer100L: 25, unit: 'ml', stage: 'Fruit Development', target: 'Powdery Mildew & Scab' },
  { name: 'Calcium Chloride (CaCl2)', defaultDosePer100L: 300, unit: 'grams', stage: 'Pre-Harvest (3-4 weeks)', target: 'Bitter Pit & Fruit Firmness' },
  { name: 'Solubor / Foliar Boron', defaultDosePer100L: 100, unit: 'grams', stage: 'Pink Bud / Bloom', target: 'Pollination & Fruit Set' }
];

@Component({
  selector: 'app-calculator-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  templateUrl: './calculator-view.html',
  styleUrl: './calculator-view.css',
})
export class CalculatorView {
  sprayService = inject(SprayData);

  chemicalPresets = APPLE_CHEMICAL_PRESETS;

  calcForm = new FormGroup({
    kanals: new FormControl<number>(14, { nonNullable: true, validators: [Validators.min(1)] }),
    appleTreeType: new FormControl<AppleTreeType>('Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', { nonNullable: true }),
    tankeyCapacityLiters: new FormControl<number>(1500, { nonNullable: true }),
    chemicalDosePer100L: new FormControl<number>(250, { nonNullable: true, validators: [Validators.min(1)] }),
    chemicalUnit: new FormControl<'grams' | 'ml' | 'kg' | 'liters'>('grams', { nonNullable: true }),
    hosePipeLengthMeters: new FormControl<number>(200, { nonNullable: true }),
    operatingPressureBar: new FormControl<number>(35, { nonNullable: true })
  });

  results = computed(() => {
    const val = this.calcForm.value;
    return this.sprayService.computeTankeyCalculation({
      kanals: val.kanals ?? 14,
      treeCount: 0,
      appleTreeType: val.appleTreeType ?? 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
      tankeyCapacityLiters: val.tankeyCapacityLiters ?? 1500,
      chemicalDosePer100L: val.chemicalDosePer100L ?? 250,
      chemicalUnit: val.chemicalUnit ?? 'grams',
      hosePipeLengthMeters: val.hosePipeLengthMeters ?? 200,
      operatingPressureBar: val.operatingPressureBar ?? 35
    });
  });

  onSelectChemicalPreset(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const match = this.chemicalPresets.find(c => c.name === select.value);
    if (match) {
      this.calcForm.patchValue({
        chemicalDosePer100L: match.defaultDosePer100L,
        chemicalUnit: match.unit
      });
    }
  }

  resetDefaults(): void {
    this.calcForm.reset({
      kanals: 14,
      appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
      tankeyCapacityLiters: 1500,
      chemicalDosePer100L: 250,
      chemicalUnit: 'grams',
      hosePipeLengthMeters: 200,
      operatingPressureBar: 35
    });
  }

  printBatchSheet(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
