import { ChangeDetectionStrategy, Component, signal, computed } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-startup-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './startup-view.html',
  styleUrl: './startup-view.css',
})
export class StartupView {
  Math = Math;

  targetTankeys = signal(120);
  pricePerTankey = signal(1550); // ₹1,550 per 1,500L Tankey
  costPerTankey = signal(450);   // ₹450 per Tankey for diesel and 2 helpers
  monthlyOverhead = signal(25000); // ₹25,000 monthly tractor depreciation/servicing

  formatInr(val: number): string {
    return '₹' + Math.round(val).toLocaleString('en-IN');
  }

  grossMonthlyRevenue = computed(() => {
    return Math.round(this.targetTankeys() * this.pricePerTankey());
  });

  monthlyVariableCosts = computed(() => {
    return Math.round(this.targetTankeys() * this.costPerTankey());
  });

  netMonthlyProfit = computed(() => {
    return this.grossMonthlyRevenue() - this.monthlyVariableCosts() - this.monthlyOverhead();
  });

  updateTankeys(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.targetTankeys.set(val);
  }

  updatePrice(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.pricePerTankey.set(val);
  }

  updateCost(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.costPerTankey.set(val);
  }
}
