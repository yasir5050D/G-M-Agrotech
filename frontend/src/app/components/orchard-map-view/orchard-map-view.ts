import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import * as d3 from 'd3';
import {
  AppleStage,
  BlockSprayStatus,
  OrchardBlock,
  OrchardBlockHistoryEntry,
  TreatmentType
} from '../../models/spray.models';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { PaginationBar } from '../pagination-bar/pagination-bar';

type MapColorMode = 'status' | 'frequency';
type StatusFilterValue = 'ALL' | BlockSprayStatus;

interface BlockStatusPalette {
  fill: string;
  hoverFill: string;
  stroke: string;
  textColor: string;
  badgeTextClass: string;
  icon: string;
  shortTag: string;
}

const STATUS_PALETTE: Record<BlockSprayStatus, BlockStatusPalette> = {
  Completed: {
    fill: '#d1fae5',
    hoverFill: '#a7f3d0',
    stroke: '#047857',
    textColor: '#064e3b',
    badgeTextClass: 'text-emerald-800',
    icon: 'check_circle',
    shortTag: 'DONE'
  },
  'In Progress': {
    fill: '#fef3c7',
    hoverFill: '#fde68a',
    stroke: '#b45309',
    textColor: '#78350f',
    badgeTextClass: 'text-amber-800',
    icon: 'local_shipping',
    shortTag: 'ACTIVE'
  },
  Scheduled: {
    fill: '#e0f2fe',
    hoverFill: '#bae6fd',
    stroke: '#0369a1',
    textColor: '#0c4a6e',
    badgeTextClass: 'text-sky-800',
    icon: 'event',
    shortTag: 'BOOKED'
  },
  'Spray Due': {
    fill: '#ffe4e6',
    hoverFill: '#fecdd3',
    stroke: '#be123c',
    textColor: '#881337',
    badgeTextClass: 'text-rose-800',
    icon: 'warning',
    shortTag: 'DUE'
  },
  'Weather Hold': {
    fill: '#ede9fe',
    hoverFill: '#ddd6fe',
    stroke: '#6d28d9',
    textColor: '#4c1d95',
    badgeTextClass: 'text-violet-800',
    icon: 'air',
    shortTag: 'HOLD'
  }
};

@Component({
  selector: 'app-orchard-map-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PaginationBar],
  templateUrl: './orchard-map-view.html',
  styleUrl: './orchard-map-view.css',
})
export class OrchardMapView {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private platformId = inject(PLATFORM_ID);

  mapSvgRef = viewChild<ElementRef<SVGSVGElement>>('mapSvg');
  timelineSvgRef = viewChild<ElementRef<SVGSVGElement>>('timelineSvg');

  blocks = this.sprayService.orchardBlocks;

  mapMode = signal<MapColorMode>('status');
  showHoseRadius = signal<boolean>(true);
  statusFilter = signal<StatusFilterValue>('ALL');
  searchQuery = signal<string>('');
  selectedBlockId = signal<string>('BLK-A1');
  hoveredBlock = signal<OrchardBlock | null>(null);
  tooltipPosition = signal<{ x: number; y: number }>({ x: 16, y: 16 });

  showLogForm = signal<boolean>(false);
  historySearch = signal<string>('');
  historyPage = signal(1);
  historyPageSize = signal(5);
  generatingPdf = signal<boolean>(false);

  private zoomBehavior: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null;
  private currentZoomTransform: d3.ZoomTransform = d3.zoomIdentity;

  readonly appleStages: AppleStage[] = [
    'Dormant Stage (Tree Wash / Horticultural Oil)',
    'Silver Tip & Green Tip',
    'Pink Bud Stage (Pre-Bloom Apple Scab Wash)',
    'Petal Fall (Calyx Stage)',
    'Fruit Development (Pea to Walnut Size)',
    'Pre-Harvest Color & Bitter Pit Calcium Wash'
  ];

  readonly treatmentTypes: TreatmentType[] = [
    'Apple Scab & Black Rot Protective Fungicide',
    'Horticultural Mineral Oil (San Jose Scale & Mite Wash)',
    'Codling Moth & Red Spider Mite High-Pressure Spray',
    'Foliar Calcium & Micronutrient Penetrating Wash',
    'Pre-Bloom Flower & Pollination Booster',
    'Harvest Color Enhancer & Stop-Drop Spray'
  ];

  readonly statusLegend: {
    status: BlockSprayStatus;
    fill: string;
    stroke: string;
    icon: string;
  }[] = [
    { status: 'Completed', fill: STATUS_PALETTE['Completed'].fill, stroke: STATUS_PALETTE['Completed'].stroke, icon: 'check_circle' },
    { status: 'In Progress', fill: STATUS_PALETTE['In Progress'].fill, stroke: STATUS_PALETTE['In Progress'].stroke, icon: 'local_shipping' },
    { status: 'Scheduled', fill: STATUS_PALETTE['Scheduled'].fill, stroke: STATUS_PALETTE['Scheduled'].stroke, icon: 'event' },
    { status: 'Spray Due', fill: STATUS_PALETTE['Spray Due'].fill, stroke: STATUS_PALETTE['Spray Due'].stroke, icon: 'warning' },
    { status: 'Weather Hold', fill: STATUS_PALETTE['Weather Hold'].fill, stroke: STATUS_PALETTE['Weather Hold'].stroke, icon: 'air' }
  ];

  logForm = new FormGroup({
    date: new FormControl('2026-11-22', { nonNullable: true, validators: [Validators.required] }),
    status: new FormControl<'Completed' | 'En Route' | 'Scheduled'>('Completed', { nonNullable: true }),
    stage: new FormControl<string>('Pre-Harvest Color & Bitter Pit Calcium Wash', { nonNullable: true, validators: [Validators.required] }),
    treatmentType: new FormControl<string>('Foliar Calcium & Micronutrient Penetrating Wash', { nonNullable: true, validators: [Validators.required] }),
    chemicalProduct: new FormControl('Calcium Chloride 300g/100L + Boron', { nonNullable: true, validators: [Validators.required] }),
    dosage: new FormControl('300g / 100L water', { nonNullable: true, validators: [Validators.required] }),
    tankeysUsed: new FormControl(2, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    pressureBar: new FormControl(34.0, { nonNullable: true, validators: [Validators.required, Validators.min(10)] }),
    driverName: new FormControl('Bilal Ahmad Wani', { nonNullable: true, validators: [Validators.required] }),
    notes: new FormControl('', { nonNullable: true })
  });

  kpiSummary = computed(() => {
    const list = this.blocks();
    let totalKanals = 0;
    let totalTrees = 0;
    let completedCount = 0;
    let completedKanals = 0;
    let activeScheduledCount = 0;
    let attentionCount = 0;
    let totalRoundsLogged = 0;

    for (const b of list) {
      totalKanals += b.kanals;
      totalTrees += b.trees;
      totalRoundsLogged += b.history.length;
      if (b.currentStatus === 'Completed') {
        completedCount++;
        completedKanals += b.kanals;
      } else if (b.currentStatus === 'In Progress' || b.currentStatus === 'Scheduled') {
        activeScheduledCount++;
      } else {
        attentionCount++;
      }
    }

    return {
      totalBlocks: list.length,
      totalKanals: Math.round(totalKanals * 10) / 10,
      totalTrees,
      completedCount,
      completedKanals: Math.round(completedKanals * 10) / 10,
      activeScheduledCount,
      attentionCount,
      totalRoundsLogged
    };
  });

  statusFilters = computed<{ value: StatusFilterValue; label: string; count: number }[]>(() => {
    const list = this.blocks();
    const countOf = (st: BlockSprayStatus) => list.filter(b => b.currentStatus === st).length;
    return [
      { value: 'ALL', label: 'All Blocks', count: list.length },
      { value: 'Completed', label: 'Completed', count: countOf('Completed') },
      { value: 'In Progress', label: 'In Progress', count: countOf('In Progress') },
      { value: 'Scheduled', label: 'Scheduled', count: countOf('Scheduled') },
      { value: 'Spray Due', label: 'Spray Due', count: countOf('Spray Due') },
      { value: 'Weather Hold', label: 'Weather Hold', count: countOf('Weather Hold') }
    ];
  });

  matchingBlockIds = computed(() => {
    const filter = this.statusFilter();
    const q = this.searchQuery().toLowerCase().trim();
    const ids = new Set<string>();
    for (const b of this.blocks()) {
      const statusOk = filter === 'ALL' || b.currentStatus === filter;
      const queryOk =
        !q ||
        b.code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.variety.toLowerCase().includes(q) ||
        b.villageName.toLowerCase().includes(q) ||
        b.orchardName.toLowerCase().includes(q) ||
        b.history.some(h => h.chemicalProduct.toLowerCase().includes(q));
      if (statusOk && queryOk) {
        ids.add(b.id);
      }
    }
    return ids;
  });

  selectedBlock = computed<OrchardBlock | null>(() => {
    const list = this.blocks();
    const target = list.find(b => b.id === this.selectedBlockId());
    return target || list[0] || null;
  });

  filteredHistory = computed<OrchardBlockHistoryEntry[]>(() => {
    const block = this.selectedBlock();
    if (!block) return [];
    const q = this.historySearch().toLowerCase().trim();
    const sorted = [...block.history].sort((a, b) => b.date.localeCompare(a.date));
    if (!q) return sorted;
    return sorted.filter(
      h =>
        h.chemicalProduct.toLowerCase().includes(q) ||
        h.stage.toLowerCase().includes(q) ||
        h.driverName.toLowerCase().includes(q) ||
        h.date.includes(q)
    );
  });

  safeHistoryPage = computed(() => Math.min(this.historyPage(), Math.max(1, Math.ceil(this.filteredHistory().length / this.historyPageSize()))));

  visibleHistory = computed<OrchardBlockHistoryEntry[]>(() => {
    const list = this.filteredHistory();
    const start = (this.safeHistoryPage() - 1) * this.historyPageSize();
    return list.slice(start, start + this.historyPageSize());
  });

  constructor() {
    // Re-render D3 Spatial Map whenever reactive map inputs change
    effect(() => {
      const svgEl = this.mapSvgRef()?.nativeElement;
      if (!isPlatformBrowser(this.platformId) || !svgEl) return;

      const blocks = this.blocks();
      const mode = this.mapMode();
      const showHose = this.showHoseRadius();
      const matched = this.matchingBlockIds();
      const selectedId = this.selectedBlock()?.id || '';

      this.renderSpatialMap(svgEl, blocks, mode, showHose, matched, selectedId);
    });

    // Re-render D3 History Timeline whenever selected block changes
    effect(() => {
      const svgEl = this.timelineSvgRef()?.nativeElement;
      const block = this.selectedBlock();
      if (!isPlatformBrowser(this.platformId) || !svgEl || !block) return;

      this.renderTimelineChart(svgEl, block.history);
    });
  }

  getStatusBadgeClass(status: BlockSprayStatus): string {
    return STATUS_PALETTE[status].badgeTextClass;
  }

  getStatusIcon(status: BlockSprayStatus): string {
    return STATUS_PALETTE[status].icon;
  }

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onHistorySearch(event: Event): void {
    this.historySearch.set((event.target as HTMLInputElement).value);
    this.historyPage.set(1);
  }

  onHistoryPageSizeChange(size: number): void {
    this.historyPageSize.set(size);
    this.historyPage.set(1);
  }

  onStatusChange(blockId: string, event: Event): void {
    const nextStatus = (event.target as HTMLSelectElement).value as BlockSprayStatus;
    this.sprayService.updateOrchardBlockStatus(blockId, nextStatus);
    void this.alert.toast(`Block ${blockId} marked ${nextStatus}`, 'success');
  }

  toggleLogForm(): void {
    const next = !this.showLogForm();
    this.showLogForm.set(next);
    const block = this.selectedBlock();
    if (next && block) {
      this.logForm.patchValue({
        driverName: block.assignedDriver || 'Bilal Ahmad Wani'
      });
    }
  }

  submitSprayLog(block: OrchardBlock): void {
    if (this.logForm.invalid) return;
    const raw = this.logForm.getRawValue();
    this.sprayService.logBlockSprayEvent(block.id, {
      date: raw.date,
      status: raw.status,
      stage: raw.stage,
      treatmentType: raw.treatmentType,
      chemicalProduct: raw.chemicalProduct.trim(),
      dosage: raw.dosage.trim(),
      tankeysUsed: Number(raw.tankeysUsed),
      pressureBar: Number(raw.pressureBar),
      driverName: raw.driverName,
      notes: raw.notes.trim() || undefined,
      windMph: this.sprayService.liveWeather().windSpeedMph,
      humidityPct: this.sprayService.liveWeather().humidityPercent
    });

    this.showLogForm.set(false);
    this.logForm.patchValue({ notes: '' });
    void this.alert.toast(`Spray run logged for ${block.code}`, 'success');
  }

  bookBlockSpray(block: OrchardBlock): void {
    const defaultTreatment: TreatmentType =
      block.scabRisk === 'Elevated'
        ? 'Apple Scab & Black Rot Protective Fungicide'
        : 'Foliar Calcium & Micronutrient Penetrating Wash';
    this.sprayService.openBookingModal({
      treatmentType: defaultTreatment,
      targetDate: block.scheduledDate || '2026-11-24'
    });
  }

  async generateBlockPdfReport(block: OrchardBlock): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || this.generatingPdf()) return;

    this.generatingPdf.set(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentWidth = pageWidth - margin * 2;

      const sortedHistory = [...block.history].sort((a, b) => b.date.localeCompare(a.date));
      const completedEntries = sortedHistory.filter(h => h.status === 'Completed');
      const totalTankeys = sortedHistory.reduce((sum, h) => sum + (h.tankeysUsed || 0), 0);
      const avgPressure =
        sortedHistory.length > 0
          ? Math.round((sortedHistory.reduce((sum, h) => sum + (h.pressureBar || 0), 0) / sortedHistory.length) * 10) / 10
          : 0;
      const weather = this.sprayService.liveWeather();

      const healthSummary = this.buildBlockHealthSummary(block, completedEntries.length);

      // 1. Header Banner
      doc.setFillColor(28, 25, 23); // stone-900
      doc.rect(0, 0, pageWidth, 34, 'F');
      doc.setFillColor(4, 120, 87); // emerald-700 accent strip
      doc.rect(0, 34, pageWidth, 2, 'F');

      doc.setTextColor(110, 231, 183);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('G&M AGROTECH SOLUTIONS  |  ORCHARD SPRAY LEDGER', margin, 11);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text(`Orchard Block Report: ${block.code}`, margin, 20);

      doc.setTextColor(214, 211, 209);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`${block.name}  |  ${block.orchardName}`, margin, 27.5);

      const generatedAt = new Date();
      const dateStamp = generatedAt.toISOString().slice(0, 10);
      doc.setFontSize(8);
      doc.text(`Generated: ${dateStamp}`, pageWidth - margin, 11, { align: 'right' });
      doc.text(`Status: ${block.currentStatus.toUpperCase()}`, pageWidth - margin, 20, { align: 'right' });
      doc.text(`Scab Risk: ${block.scabRisk}`, pageWidth - margin, 27.5, { align: 'right' });

      let y = 44;

      // 2. Health Status & Agronomic Assessment Box
      doc.setFillColor(healthSummary.bgRgb[0], healthSummary.bgRgb[1], healthSummary.bgRgb[2]);
      doc.setDrawColor(healthSummary.borderRgb[0], healthSummary.borderRgb[1], healthSummary.borderRgb[2]);
      doc.setLineWidth(0.4);
      const advisoryLines: string[] = doc.splitTextToSize(healthSummary.recommendation, contentWidth - 10);
      const healthBoxHeight = 20 + advisoryLines.length * 4.5;
      doc.roundedRect(margin, y, contentWidth, healthBoxHeight, 2.5, 2.5, 'FD');

      doc.setTextColor(healthSummary.titleRgb[0], healthSummary.titleRgb[1], healthSummary.titleRgb[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(`BLOCK HEALTH STATUS: ${healthSummary.label.toUpperCase()}`, margin + 5, y + 7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(68, 64, 60);
      doc.text(
        `Current Status: ${block.currentStatus}   |   Scab Risk: ${block.scabRisk}   |   Next Stage: ${block.nextRecommendedStage}`,
        margin + 5,
        y + 13
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(41, 37, 36);
      doc.text(advisoryLines, margin + 5, y + 19);

      y += healthBoxHeight + 6;

      // 3. Block Profile & Spatial Telemetry Grid
      doc.setTextColor(28, 25, 23);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Block Specifications & Field Telemetry', margin, y);
      y += 3;

      const metaRows: [string, string, string, string][] = [
        ['Sector', block.sector.replace(/\u00b7/g, '-'), 'Village', block.villageName],
        ['Cultivar / Variety', block.variety, 'Area & Tree Count', `${block.kanals} Kanals (${block.trees} trees)`],
        ['Canopy Profile', block.canopyType, 'Elevation & Hose', `${block.elevationMeters}m ASL  |  ${block.hoseRequiredMeters}m pipe`],
        ['Assigned Operator', block.assignedDriver || 'Unassigned', 'Last Sprayed Date', block.lastSprayedDate || 'Not recorded']
      ];

      doc.setDrawColor(214, 211, 209);
      doc.setLineWidth(0.25);
      const colLabelW = 30;
      const colValW = (contentWidth - colLabelW * 2) / 2;

      for (const [l1, v1, l2, v2] of metaRows) {
        const v1Lines: string[] = doc.splitTextToSize(v1, colValW - 4);
        const v2Lines: string[] = doc.splitTextToSize(v2, colValW - 4);
        const rowH = Math.max(8, Math.max(v1Lines.length, v2Lines.length) * 4.2 + 3.5);

        doc.setFillColor(250, 250, 249);
        doc.rect(margin, y, colLabelW, rowH, 'FD');
        doc.setFillColor(255, 255, 255);
        doc.rect(margin + colLabelW, y, colValW, rowH, 'FD');
        doc.setFillColor(250, 250, 249);
        doc.rect(margin + colLabelW + colValW, y, colLabelW, rowH, 'FD');
        doc.setFillColor(255, 255, 255);
        doc.rect(margin + colLabelW * 2 + colValW, y, colValW, rowH, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(120, 113, 108);
        doc.text(l1, margin + 2.5, y + 5.2);
        doc.text(l2, margin + colLabelW + colValW + 2.5, y + 5.2);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(28, 25, 23);
        doc.text(v1Lines, margin + colLabelW + 2.5, y + 5.2);
        doc.text(v2Lines, margin + colLabelW * 2 + colValW + 2.5, y + 5.2);

        y += rowH;
      }

      y += 6;

      // 4. 4-Card KPI Summary Row
      const kpiW = contentWidth / 4;
      const kpis: { label: string; value: string; sub: string }[] = [
        { label: 'COMPLETED ROUNDS', value: `${completedEntries.length} / ${sortedHistory.length}`, sub: '2026 season logs' },
        { label: 'TOTAL TANKEYS', value: `${totalTankeys}`, sub: 'Tractor trolley loads' },
        { label: 'AVG HTP PRESSURE', value: avgPressure > 0 ? `${avgPressure} Bar` : 'N/A', sub: 'Target 30-35 Bar' },
        { label: 'VALLEY WIND', value: `${weather.windSpeedMph} MPH`, sub: `Drift risk: ${weather.driftRisk}` }
      ];

      kpis.forEach((k, idx) => {
        const kx = margin + idx * kpiW;
        doc.setFillColor(245, 245, 244);
        doc.setDrawColor(214, 211, 209);
        doc.rect(kx, y, kpiW, 18, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(120, 113, 108);
        doc.text(k.label, kx + 3, y + 5);

        doc.setFontSize(11);
        doc.setTextColor(28, 25, 23);
        doc.text(k.value, kx + 3, y + 11.2);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(87, 83, 78);
        doc.text(k.sub, kx + 3, y + 15.6);
      });

      y += 25;

      // 5. Chronological Spray History Table
      doc.setTextColor(28, 25, 23);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`Chronological Spray Application History (${sortedHistory.length} Entries)`, margin, y);
      y += 3.5;

      const cols = {
        date: { x: margin, w: 22 },
        status: { x: margin + 22, w: 20 },
        treatment: { x: margin + 42, w: 72 },
        dosage: { x: margin + 114, w: 32 },
        operator: { x: margin + 146, w: contentWidth - 146 }
      };

      const drawTableHeader = (topY: number): number => {
        doc.setFillColor(28, 25, 23);
        doc.rect(margin, topY, contentWidth, 7.5, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.6);
        doc.text('Date', cols.date.x + 2, topY + 5);
        doc.text('Status', cols.status.x + 2, topY + 5);
        doc.text('Chemical Product & Stage', cols.treatment.x + 2, topY + 5);
        doc.text('Dosage / Rig', cols.dosage.x + 2, topY + 5);
        doc.text('Operator & Weather', cols.operator.x + 2, topY + 5);
        return topY + 7.5;
      };

      y = drawTableHeader(y);

      if (sortedHistory.length === 0) {
        doc.setFillColor(250, 250, 249);
        doc.setDrawColor(214, 211, 209);
        doc.rect(margin, y, contentWidth, 12, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(120, 113, 108);
        doc.text('No spray application history has been recorded for this block yet.', margin + 4, y + 7.5);
      } else {
        sortedHistory.forEach((entry, index) => {
          const cleanNotes = entry.notes ? entry.notes.replace(/[\u2013\u2014]/g, '-') : '';
          const treatmentBlock = `${entry.chemicalProduct}\n${entry.stage}${cleanNotes ? `\nNote: ${cleanNotes}` : ''}`;
          const dosageBlock = `${entry.dosage}\n${entry.tankeysUsed} tankeys @ ${entry.pressureBar} bar`;
          const weatherBits: string[] = [];
          if (entry.windMph !== undefined) weatherBits.push(`${entry.windMph} MPH`);
          if (entry.humidityPct !== undefined) weatherBits.push(`${entry.humidityPct}% RH`);
          const operatorBlock = `${entry.driverName}${weatherBits.length > 0 ? `\n${weatherBits.join(' | ')}` : ''}`;

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          const treatLines: string[] = doc.splitTextToSize(treatmentBlock, cols.treatment.w - 4);
          const dosageLines: string[] = doc.splitTextToSize(dosageBlock, cols.dosage.w - 4);
          const opLines: string[] = doc.splitTextToSize(operatorBlock, cols.operator.w - 4);

          const maxLines = Math.max(treatLines.length, dosageLines.length, opLines.length, 2);
          const rowHeight = maxLines * 3.9 + 4.5;

          if (y + rowHeight > pageHeight - 20) {
            doc.addPage();
            y = drawTableHeader(16);
          }

          if (index % 2 === 1) {
            doc.setFillColor(250, 250, 249);
          } else {
            doc.setFillColor(255, 255, 255);
          }
          doc.setDrawColor(231, 229, 228);
          doc.rect(margin, y, contentWidth, rowHeight, 'FD');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(28, 25, 23);
          doc.text(entry.date, cols.date.x + 2, y + 5);

          if (entry.status === 'Completed') {
            doc.setTextColor(4, 120, 87);
          } else if (entry.status === 'En Route') {
            doc.setTextColor(180, 83, 9);
          } else {
            doc.setTextColor(3, 105, 161);
          }
          doc.text(entry.status, cols.status.x + 2, y + 5);

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(41, 37, 36);
          doc.text(treatLines, cols.treatment.x + 2, y + 5);
          doc.text(dosageLines, cols.dosage.x + 2, y + 5);
          doc.text(opLines, cols.operator.x + 2, y + 5);

          y += rowHeight;
        });
      }

      // 6. Page Footer on All Pages
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setDrawColor(214, 211, 209);
        doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(120, 113, 108);
        doc.text(
          'G&M Agrotech Solutions  |  Official Orchard Block Spray & Health Ledger',
          margin,
          pageHeight - 8
        );
        doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      }

      const safeCode = block.code.replace(/[^a-zA-Z0-9_-]/g, '');
      const fileName = `MG_Agro_Block_${safeCode}_Report_${dateStamp}.pdf`;
      doc.save(fileName);

      void this.alert.toast(`Downloaded PDF report for ${block.code}`, 'success');
    } catch (err) {
      console.error('Failed to generate block PDF report:', err);
      void this.alert.error('PDF Export Failed', 'Could not generate the block report PDF. Please try again.');
    } finally {
      this.generatingPdf.set(false);
    }
  }

  private buildBlockHealthSummary(
    block: OrchardBlock,
    completedCount: number
  ): {
    label: string;
    recommendation: string;
    bgRgb: [number, number, number];
    borderRgb: [number, number, number];
    titleRgb: [number, number, number];
  } {
    if (block.currentStatus === 'Spray Due' || block.scabRisk === 'Elevated') {
      return {
        label: 'Attention Required - Protective Coverage Overdue',
        recommendation: `Scab risk is elevated with ${completedCount} completed seasonal rounds. Prioritize tractor HTP dispatch (${block.hoseRequiredMeters}m hose rollout) during the next calm morning window (< 7 MPH wind) for ${block.nextRecommendedStage}.`,
        bgRgb: [255, 241, 242],
        borderRgb: [225, 29, 72],
        titleRgb: [159, 18, 57]
      };
    }

    if (block.currentStatus === 'Weather Hold') {
      return {
        label: 'Weather Hold - Drift Precaution Active',
        recommendation: `Application is paused due to elevated valley gusts. Resume ${block.nextRecommendedStage} once sustained wind drops below 7 MPH and Delta-T remains within safe deposition bounds.`,
        bgRgb: [245, 243, 255],
        borderRgb: [124, 58, 237],
        titleRgb: [91, 33, 182]
      };
    }

    if (block.currentStatus === 'In Progress' || block.currentStatus === 'Scheduled') {
      return {
        label: 'Active Care - Scheduled Coverage Underway',
        recommendation: `Block is actively queued with ${block.assignedDriver || 'fleet rig'} (${completedCount} prior completed rounds). Next milestone: ${block.nextRecommendedStage}. Maintain 30-35 bar gun calibration for uniform upper canopy coverage.`,
        bgRgb: [240, 249, 255],
        borderRgb: [2, 132, 199],
        titleRgb: [7, 89, 133]
      };
    }

    return {
      label: 'Healthy & Protected',
      recommendation: `Canopy protection is up to date with ${completedCount} verified spray runs completed (last sprayed ${block.lastSprayedDate}). Scab risk remains Protected; prepare for ${block.nextRecommendedStage} at the next phenological milestone.`,
      bgRgb: [236, 253, 245],
      borderRgb: [5, 150, 105],
      titleRgb: [6, 95, 70]
    };
  }

  zoomIn(): void {
    const svgEl = this.mapSvgRef()?.nativeElement;
    if (!svgEl || !this.zoomBehavior) return;
    d3.select(svgEl).transition().duration(250).call(this.zoomBehavior.scaleBy, 1.25);
  }

  zoomOut(): void {
    const svgEl = this.mapSvgRef()?.nativeElement;
    if (!svgEl || !this.zoomBehavior) return;
    d3.select(svgEl).transition().duration(250).call(this.zoomBehavior.scaleBy, 0.8);
  }

  resetZoom(): void {
    const svgEl = this.mapSvgRef()?.nativeElement;
    if (!svgEl || !this.zoomBehavior) return;
    d3.select(svgEl).transition().duration(300).call(this.zoomBehavior.transform, d3.zoomIdentity);
  }

  private renderSpatialMap(
    svgEl: SVGSVGElement,
    blocks: OrchardBlock[],
    mode: MapColorMode,
    showHose: boolean,
    matched: Set<string>,
    selectedId: string
  ): void {
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    // SVG Pattern Definitions (orchard tree rows texture)
    const defs = svg.append('defs');
    const rowPattern = defs
      .append('pattern')
      .attr('id', 'orchard-rows-pattern')
      .attr('width', 14)
      .attr('height', 14)
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(12)');

    rowPattern
      .append('line')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', 14)
      .attr('y2', 0)
      .attr('stroke', '#1c1917')
      .attr('stroke-opacity', 0.06)
      .attr('stroke-width', 1.2);

    rowPattern
      .append('circle')
      .attr('cx', 7)
      .attr('cy', 7)
      .attr('r', 1.1)
      .attr('fill', '#1c1917')
      .attr('fill-opacity', 0.08);

    // Root transform layer controlled by d3.zoom
    const rootG = svg.append('g').attr('class', 'map-viewport');

    if (!this.zoomBehavior) {
      this.zoomBehavior = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.85, 3.2])
        .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
          this.currentZoomTransform = event.transform;
          svg.select<SVGGElement>('g.map-viewport').attr('transform', event.transform.toString());
        });
    }

    svg.call(this.zoomBehavior);
    rootG.attr('transform', this.currentZoomTransform.toString());

    // 1. Survey Grid Background
    const gridG = rootG.append('g').attr('class', 'survey-grid');
    for (let x = 100; x < 1000; x += 100) {
      gridG
        .append('line')
        .attr('x1', x)
        .attr('y1', 0)
        .attr('x2', x)
        .attr('y2', 600)
        .attr('stroke', '#e7e5e4')
        .attr('stroke-width', 0.8);
    }
    for (let y = 100; y < 600; y += 100) {
      gridG
        .append('line')
        .attr('x1', 0)
        .attr('y1', y)
        .attr('x2', 1000)
        .attr('y2', y)
        .attr('stroke', '#e7e5e4')
        .attr('stroke-width', 0.8);
    }

    // 2. Topographic Elevation Contours
    const contourCurve = d3.line<[number, number]>().curve(d3.curveCatmullRom);
    const contours: { label: string; pts: [number, number][] }[] = [
      { label: '1960m', pts: [[20, 95], [260, 75], [520, 88], [790, 102], [975, 130]] },
      { label: '1920m', pts: [[20, 265], [270, 250], [540, 268], [810, 285], [975, 305]] },
      { label: '1880m', pts: [[20, 465], [280, 458], [560, 475], [820, 482], [975, 495]] }
    ];

    const contourG = rootG.append('g').attr('class', 'topo-contours');
    for (const c of contours) {
      contourG
        .append('path')
        .attr('d', contourCurve(c.pts) || '')
        .attr('fill', 'none')
        .attr('stroke', '#d6d3d1')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '4 4');

      const anchor = c.pts[0];
      contourG
        .append('text')
        .attr('x', anchor[0] + 4)
        .attr('y', anchor[1] - 5)
        .attr('fill', '#a8a29e')
        .attr('font-size', '9px')
        .attr('font-family', 'ui-monospace, monospace')
        .text(c.label);
    }

    // 3. Mountain Spring Canal (Water Tender Intake)
    const canalPts: [number, number][] = [
      [18, 412],
      [260, 424],
      [520, 428],
      [780, 438],
      [975, 452]
    ];
    rootG
      .append('path')
      .attr('d', contourCurve(canalPts) || '')
      .attr('fill', 'none')
      .attr('stroke', '#38bdf8')
      .attr('stroke-opacity', 0.45)
      .attr('stroke-width', 6)
      .attr('stroke-linecap', 'round');

    rootG
      .append('text')
      .attr('x', 825)
      .attr('y', 432)
      .attr('fill', '#0284c7')
      .attr('font-size', '9px')
      .attr('font-weight', '700')
      .text('Spring Water Canal');

    // 4. Tractor Access Road & Feeder Lane
    const roadLine = d3.line<[number, number]>().curve(d3.curveCatmullRom);
    const mainRoad: [number, number][] = [
      [18, 214],
      [355, 222],
      [616, 236],
      [970, 266]
    ];
    const feederLane: [number, number][] = [
      [355, 42],
      [355, 222],
      [345, 422],
      [480, 588]
    ];

    const roadG = rootG.append('g').attr('class', 'tractor-roads');
    roadG
      .append('path')
      .attr('d', roadLine(mainRoad) || '')
      .attr('fill', 'none')
      .attr('stroke', '#78716c')
      .attr('stroke-width', 8)
      .attr('stroke-opacity', 0.35);

    roadG
      .append('path')
      .attr('d', roadLine(mainRoad) || '')
      .attr('fill', 'none')
      .attr('stroke', '#f5f5f4')
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '7 6');

    roadG
      .append('path')
      .attr('d', roadLine(feederLane) || '')
      .attr('fill', 'none')
      .attr('stroke', '#78716c')
      .attr('stroke-width', 6)
      .attr('stroke-opacity', 0.28);

    // 5. Color Scale for Frequency Heatmap Mode
    const maxRounds = Math.max(5, d3.max(blocks, b => b.history.length) || 5);
    const freqScale = d3
      .scaleSequential(d3.interpolateYlGn)
      .domain([1, maxRounds]);

    const polygonGen = d3.line<[number, number]>().curve(d3.curveLinearClosed);

    // 6. Orchard Block Polygons
    const blocksG = rootG.append('g').attr('class', 'orchard-blocks');

    const blockGroups = blocksG
      .selectAll<SVGGElement, OrchardBlock>('g.block-node')
      .data(blocks, d => d.id)
      .enter()
      .append('g')
      .attr('class', 'block-node')
      .style('cursor', 'pointer')
      .style('opacity', d => (matched.has(d.id) ? 1 : 0.28))
      .on('click', (_event, d) => {
        this.selectedBlockId.set(d.id);
      })
      .on('mouseenter', (event: MouseEvent, d: OrchardBlock) => {
        this.hoveredBlock.set(d);
        this.updateTooltipCoords(event, svgEl);
      })
      .on('mousemove', (event: MouseEvent) => {
        this.updateTooltipCoords(event, svgEl);
      })
      .on('mouseleave', () => {
        this.hoveredBlock.set(null);
      });

    // Base fill polygon
    blockGroups
      .append('path')
      .attr('d', d => polygonGen(d.polygon) || '')
      .attr('fill', d => {
        if (mode === 'frequency') {
          return freqScale(Math.max(1, d.history.length));
        }
        return STATUS_PALETTE[d.currentStatus].fill;
      })
      .attr('stroke', d => {
        if (d.id === selectedId) return '#1c1917';
        if (mode === 'frequency') return '#3f6212';
        return STATUS_PALETTE[d.currentStatus].stroke;
      })
      .attr('stroke-width', d => (d.id === selectedId ? 3.2 : 1.5))
      .attr('stroke-linejoin', 'round');

    // Subtle orchard tree-row texture overlay
    blockGroups
      .append('path')
      .attr('d', d => polygonGen(d.polygon) || '')
      .attr('fill', 'url(#orchard-rows-pattern)')
      .attr('pointer-events', 'none');

    // Selection Outer Ring
    blockGroups
      .filter(d => d.id === selectedId)
      .append('path')
      .attr('d', d => polygonGen(d.polygon) || '')
      .attr('fill', 'none')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '5 3')
      .attr('pointer-events', 'none');

    // In-polygon Block Labels
    blockGroups
      .append('text')
      .attr('x', d => d.centroid[0])
      .attr('y', d => d.centroid[1] - 12)
      .attr('text-anchor', 'middle')
      .attr('font-size', '13px')
      .attr('font-weight', '800')
      .attr('font-family', 'ui-monospace, monospace')
      .attr('fill', d => this.getBlockLabelColor(d, mode))
      .attr('pointer-events', 'none')
      .text(d => d.code);

    blockGroups
      .append('text')
      .attr('x', d => d.centroid[0])
      .attr('y', d => d.centroid[1] + 5)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10.5px')
      .attr('font-weight', '600')
      .attr('fill', d => this.getBlockLabelColor(d, mode))
      .attr('fill-opacity', 0.88)
      .attr('pointer-events', 'none')
      .text(d => `${d.kanals}K · ${d.trees}T`);

    blockGroups
      .append('text')
      .attr('x', d => d.centroid[0])
      .attr('y', d => d.centroid[1] + 21)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9.5px')
      .attr('font-weight', '700')
      .attr('letter-spacing', '0.06em')
      .attr('fill', d => this.getBlockLabelColor(d, mode))
      .attr('pointer-events', 'none')
      .text(d =>
        mode === 'frequency'
          ? `${d.history.length} ROUNDS`
          : `${STATUS_PALETTE[d.currentStatus].shortTag} · ${d.currentStatus.toUpperCase()}`
      );

    // 7. Tractor Staging Bays & Optional 250m Hose Reach Rings
    const stagingBays: { id: string; label: string; x: number; y: number }[] = [
      { id: 'BAY-W', label: 'Staging Bay 1 (West Lane)', x: 355, y: 222 },
      { id: 'BAY-E', label: 'Staging Bay 2 (East Ridge)', x: 616, y: 236 }
    ];

    if (showHose) {
      const hoseG = rootG
        .append('g')
        .attr('class', 'hose-reach-rings')
        .attr('pointer-events', 'none');

      for (const bay of stagingBays) {
        hoseG
          .append('circle')
          .attr('cx', bay.x)
          .attr('cy', bay.y)
          .attr('r', 175)
          .attr('fill', '#059669')
          .attr('fill-opacity', 0.04)
          .attr('stroke', '#047857')
          .attr('stroke-width', 1.4)
          .attr('stroke-dasharray', '6 5');

        hoseG
          .append('circle')
          .attr('cx', bay.x)
          .attr('cy', bay.y)
          .attr('r', 110)
          .attr('fill', 'none')
          .attr('stroke', '#047857')
          .attr('stroke-opacity', 0.35)
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '3 4');
      }
    }

    const bayG = rootG.append('g').attr('class', 'staging-bays').attr('pointer-events', 'none');
    for (const bay of stagingBays) {
      bayG
        .append('circle')
        .attr('cx', bay.x)
        .attr('cy', bay.y)
        .attr('r', 6.5)
        .attr('fill', '#1c1917')
        .attr('stroke', '#34d399')
        .attr('stroke-width', 2);

      bayG
        .append('text')
        .attr('x', bay.x + 10)
        .attr('y', bay.y - 8)
        .attr('font-size', '9px')
        .attr('font-weight', '700')
        .attr('fill', '#1c1917')
        .text(bay.label);
    }
  }

  private renderTimelineChart(svgEl: SVGSVGElement, history: OrchardBlockHistoryEntry[]): void {
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 360;
    const height = 96;
    const margin = { top: 18, right: 16, bottom: 26, left: 16 };
    const innerWidth = width - margin.left - margin.right;

    const g = svg.append('g').attr('transform', `translate(${margin.left},0)`);

    const parsed = history
      .map(entry => ({
        entry,
        dt: new Date(`${entry.date}T00:00:00`)
      }))
      .filter(item => !Number.isNaN(item.dt.getTime()))
      .sort((a, b) => a.dt.getTime() - b.dt.getTime());

    const minDate = new Date('2026-03-01T00:00:00');
    const maxDate = new Date('2026-12-05T00:00:00');

    const xScale = d3.scaleTime().domain([minDate, maxDate]).range([0, innerWidth]);

    const axisY = height - margin.bottom;
    const axis = d3
      .axisBottom<Date>(xScale)
      .ticks(5)
      .tickFormat(d3.timeFormat('%b'));

    const axisG = g
      .append('g')
      .attr('transform', `translate(0, ${axisY})`)
      .call(axis);

    axisG.selectAll('path, line').attr('stroke', '#d6d3d1');
    axisG
      .selectAll('text')
      .attr('fill', '#78716c')
      .attr('font-size', '9px')
      .attr('font-family', 'ui-monospace, monospace');

    // Baseline guide
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', axisY - 24)
      .attr('y2', axisY - 24)
      .attr('stroke', '#e7e5e4')
      .attr('stroke-width', 1.5);

    // Lollipop stems & dots
    parsed.forEach((item, idx) => {
      const cx = Math.max(6, Math.min(innerWidth - 6, xScale(item.dt)));
      const cy = idx % 2 === 0 ? axisY - 24 : axisY - 38;
      const color =
        item.entry.status === 'Completed'
          ? '#047857'
          : item.entry.status === 'En Route'
            ? '#d97706'
            : '#0284c7';

      g.append('line')
        .attr('x1', cx)
        .attr('x2', cx)
        .attr('y1', axisY)
        .attr('y2', cy)
        .attr('stroke', color)
        .attr('stroke-opacity', 0.45)
        .attr('stroke-width', 1.5);

      const dot = g
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', 5)
        .attr('fill', color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);

      dot
        .append('title')
        .text(`${item.entry.date}: ${item.entry.chemicalProduct} (${item.entry.status})`);

      g.append('text')
        .attr('x', cx)
        .attr('y', cy - 8)
        .attr('text-anchor', 'middle')
        .attr('font-size', '8px')
        .attr('font-family', 'ui-monospace, monospace')
        .attr('font-weight', '700')
        .attr('fill', '#44403c')
        .text(item.entry.date.slice(5));
    });
  }

  private getBlockLabelColor(block: OrchardBlock, mode: MapColorMode): string {
    if (mode === 'frequency') {
      return block.history.length >= 4 ? '#ffffff' : '#1c1917';
    }
    return STATUS_PALETTE[block.currentStatus].textColor;
  }

  private updateTooltipCoords(event: MouseEvent, svgEl: SVGSVGElement): void {
    const rect = svgEl.getBoundingClientRect();
    const rawX = event.clientX - rect.left + 14;
    const rawY = event.clientY - rect.top - 12;
    const clampedX = Math.min(Math.max(8, rawX), Math.max(8, rect.width - 252));
    const clampedY = Math.min(Math.max(8, rawY), Math.max(8, rect.height - 132));
    this.tooltipPosition.set({ x: clampedX, y: clampedY });
  }
}
