import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { GrowerOrchardRecord } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-subscription-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, PaginationBar],
  templateUrl: './subscription-view.html',
  styleUrl: './subscription-view.css',
})
export class SubscriptionView {
  activeSection = signal<'passes' | 'ledgers' | 'roadmap'>('passes');
  sprayService = inject(SprayData);
  private alert = inject(Alert);

  enrollModalOpen = signal(false);
  activeCertRecord = signal<GrowerOrchardRecord | null>(null);

  ledgerSearch = signal<string>('');
  planFilter = signal<string>('ALL');
  villageFilter = signal<string>('ALL');
  ledgerPage = signal<number>(1);
  ledgerPageSize = signal<number>(5);

  availableLedgerVillages = computed(() => {
    const set = new Set<string>();
    for (const r of this.sprayService.growerRecords()) {
      if (r.village) set.add(r.village);
    }
    return Array.from(set).sort();
  });

  filteredRecords = computed(() => {
    const list = this.sprayService.growerRecords();
    const q = this.ledgerSearch().toLowerCase().trim();
    const plan = this.planFilter();
    const vil = this.villageFilter();

    return list.filter(rec => {
      const matchPlan = plan === 'ALL' || rec.subscriptionPlan === plan;
      const matchVil = vil === 'ALL' || rec.village === vil;
      const matchQuery = !q ||
        rec.growerName.toLowerCase().includes(q) ||
        rec.farmName.toLowerCase().includes(q) ||
        rec.village.toLowerCase().includes(q) ||
        rec.lastChemicalUsed.toLowerCase().includes(q) ||
        rec.nextScheduledRound.toLowerCase().includes(q);
      return matchPlan && matchVil && matchQuery;
    });
  });

  safeLedgerPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredRecords().length / Math.max(1, this.ledgerPageSize())));
    return Math.min(Math.max(1, this.ledgerPage()), totalPages);
  });

  paginatedRecords = computed(() => {
    const start = (this.safeLedgerPage() - 1) * this.ledgerPageSize();
    return this.filteredRecords().slice(start, start + this.ledgerPageSize());
  });

  onLedgerSearch(event: Event): void {
    this.ledgerSearch.set((event.target as HTMLInputElement).value);
    this.ledgerPage.set(1);
  }

  onPlanFilterChange(event: Event): void {
    this.planFilter.set((event.target as HTMLSelectElement).value);
    this.ledgerPage.set(1);
  }

  onVillageFilterChange(event: Event): void {
    this.villageFilter.set((event.target as HTMLSelectElement).value);
    this.ledgerPage.set(1);
  }

  onLedgerPageSizeChange(size: number): void {
    this.ledgerPageSize.set(size);
    this.ledgerPage.set(1);
  }

  enrollForm = new FormGroup({
    growerName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    farmName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    village: new FormControl('Keller (Main Town & Tehsil HQ)', { nonNullable: true, validators: [Validators.required] }),
    subscriptionPlan: new FormControl('Full Season 7-Round Apple Tankey Pass', { nonNullable: true, validators: [Validators.required] }),
    totalKanals: new FormControl(12, { nonNullable: true, validators: [Validators.min(1)] }),
    totalTrees: new FormControl(360, { nonNullable: true, validators: [Validators.min(10)] })
  });

  openEnrollModal(planName: string): void {
    this.enrollForm.patchValue({ subscriptionPlan: planName });
    this.enrollModalOpen.set(true);
  }

  async submitEnrollment(): Promise<void> {
    if (this.enrollForm.invalid) return;
    const v = this.enrollForm.value;

    const ok = await this.alert.confirm({
      title: 'Enroll Orchard in Seasonal Pass?',
      text: `Create compliance ledger for ${v.farmName} (${v.totalKanals} Kanals in ${v.village}) under ${v.subscriptionPlan}?`,
      confirmText: 'Create Pass Record',
      cancelText: 'Review',
      icon: 'question'
    });
    if (!ok) return;

    this.sprayService.addGrowerSubscriptionRecord({
      growerName: v.growerName || 'Grower',
      farmName: v.farmName || 'Orchard',
      village: v.village || 'Keller (Main Town & Tehsil HQ)',
      totalKanals: v.totalKanals || 10,
      totalTrees: v.totalTrees || 300,
      tankeyCapacity: '1,500L Tankey',
      subscriptionPlan: v.subscriptionPlan || 'Full Season 7-Round Apple Tankey Pass',
      seasonYear: 2026,
      completedRounds: 1,
      nextScheduledRound: 'Pink Bud Scab Protective Wash',
      lastChemicalUsed: 'Dormant Mineral Oil',
      scabInfestationScore: 'Clean (0%)'
    });

    this.enrollModalOpen.set(false);
    this.enrollForm.reset({
      growerName: '',
      farmName: '',
      village: 'Keller (Main Town & Tehsil HQ)',
      subscriptionPlan: 'Full Season 7-Round Apple Tankey Pass',
      totalKanals: 12,
      totalTrees: 360
    });

    await this.alert.success(
      'Orchard Compliance Pass Created',
      `${v.farmName || 'Orchard'} has been added to the active seasonal compliance ledger.`
    );
  }

  viewCertificate(rec: GrowerOrchardRecord): void {
    this.activeCertRecord.set(rec);
  }

  printCert(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
