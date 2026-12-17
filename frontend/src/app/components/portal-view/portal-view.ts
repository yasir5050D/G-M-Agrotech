import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { AppleTreeType, TreatmentType, SprayJob, SprayServiceOption } from '../../models/spray.models';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';
import { catchError, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-portal-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, PaginationBar],
  templateUrl: './portal-view.html',
  styleUrl: './portal-view.css',
})
export class PortalView {
  sprayService = inject(SprayData);
  private api = inject(ApiService);
  private alert = inject(Alert);
  Math = Math;

  todayDateString = new Date().toISOString().substring(0, 10);
  reviewModalOpen = signal(false);
  advanceReceiptJob = signal<SprayJob | null>(null);
  selectedPaymentTier = signal<'30%' | '50%' | '100%'>('30%');
  feedbackPage = signal(1);
  feedbackPageSize = signal(3);
  feedbackResult = toSignal(toObservable(computed(() => ({ page: this.feedbackPage(), pageSize: this.feedbackPageSize() }))).pipe(switchMap(query => this.api.getFeedbacks(query)), map(response => ({ rows: response.feedbacks.map(item => this.sprayService.mapBackendFeedback(item)), total: response.pagination?.total ?? response.feedbacks.length })), catchError(() => of({ rows: [], total: 0 }))), { initialValue: { rows: [], total: 0 } });
  paginatedFeedback = computed(() => this.feedbackResult().rows);

  onFeedbackPageSizeChange(size: number): void {
    this.feedbackPageSize.set(size);
    this.feedbackPage.set(1);
  }

  // Booking Form with contact details, orchard size, and preferred spray date
  bookingForm = new FormGroup({
    clientName: new FormControl('Ghulam Mohammad Dar', { nonNullable: true, validators: [Validators.required] }),
    farmName: new FormControl('Dar Heritage Apple Block', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('(555) 721-4820', { nonNullable: true, validators: [Validators.required] }),
    villageName: new FormControl('Central Village Apple Orchards', { nonNullable: true, validators: [Validators.required] }),
    kanals: new FormControl<number>(14, { nonNullable: true, validators: [Validators.min(1)] }),
    appleTreeType: new FormControl<AppleTreeType>('Traditional Tall Apple Trees (Large Canopy, 25-30 ft)', { nonNullable: true }),
    appleVariety: new FormControl('Red Delicious & Kulu Delicious', { nonNullable: true, validators: [Validators.required] }),
    targetDate: new FormControl(new Date().toISOString().substring(0, 10), { nonNullable: true, validators: [Validators.required] }),
    preferredTimeSlot: new FormControl('Early Morning (06:00 - 09:00)', { nonNullable: true }),
    treatmentType: new FormControl<TreatmentType>('Apple Scab & Black Rot Protective Fungicide', { nonNullable: true }),
    tankeyCapacityLiters: new FormControl<number>(1500, { nonNullable: true }),
    sprayServiceOption: new FormControl<SprayServiceOption>('self_spray', { nonNullable: true }),
    hosePipeLengthMeters: new FormControl<number>(200, { nonNullable: true }),
    chemicalProduct: new FormControl('Mancozeb 75% WP + Hexaconazole', { nonNullable: true }),
    paymentMethod: new FormControl<'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher'>('UPI / Instant Bank Pay', { nonNullable: true })
  });

  bookingFormState = toSignal(this.bookingForm.valueChanges, { initialValue: this.bookingForm.getRawValue() });

  reviewForm = new FormGroup({
    growerName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    villageName: new FormControl('Central Village Apple Orchards', { nonNullable: true, validators: [Validators.required] }),
    appleVariety: new FormControl('Red Delicious', { nonNullable: true, validators: [Validators.required] }),
    tankeyCount: new FormControl<number>(3, { nonNullable: true }),
    treatmentDone: new FormControl('Apple Scab Protective Fungicide', { nonNullable: true }),
    reviewText: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    yieldImprovementNotes: new FormControl('+25% A-grade fruit yield')
  });

  upcomingDates = computed(() => {
    return this.sprayService.getUpcomingDatesAvailability(14);
  });

  selectedVillageDistance = computed(() => {
    const vName = this.bookingFormState().villageName;
    const match = this.sprayService.villages().find(v => v.name === vName);
    return match ? match.distanceKm : 1.0;
  });

  selectedDateAvailability = computed(() => {
    const d = this.bookingFormState().targetDate || this.todayDateString;
    return this.sprayService.getDateAvailability(d);
  });

  quoteDetails = computed(() => {
    const val = this.bookingFormState();
    return this.sprayService.computeQuote({
      kanals: val.kanals ?? 14,
      appleTreeType: val.appleTreeType ?? 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
      tankeyCapacityLiters: val.tankeyCapacityLiters ?? 1500,
      sprayServiceOption: val.sprayServiceOption ?? 'self_spray',
      treatmentType: val.treatmentType ?? 'Apple Scab & Black Rot Protective Fungicide',
      urgency: 'Pre-Rain Priority (24-48 hrs)',
      includeWaterSourceFilling: false,
      hosePipeLengthMeters: val.hosePipeLengthMeters ?? 200,
      villageDistanceKm: this.selectedVillageDistance()
    });
  });

  currentAdvanceAmount = computed(() => {
    const total = this.quoteDetails().totalEstimatedQuote;
    const tier = this.selectedPaymentTier();
    if (tier === '100%') return total;
    if (tier === '50%') return Math.round(total * 0.5);
    return Math.round(total * 0.3);
  });

  scrollToBooking(): void {
    const el = document.getElementById('booking-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  pickDate(dateStr: string): void {
    this.bookingForm.patchValue({ targetDate: dateStr });
    void this.sprayService.refreshDateAvailability(dateStr);
  }

  selectVillageForBooking(villageName: string): void {
    this.bookingForm.patchValue({ villageName });
    this.scrollToBooking();
  }

  async submitBooking(): Promise<void> {
    if (!this.sprayService.isLoggedIn()) {
      this.sprayService.loginPromptReason.set(
        'Orchard spray bookings are restricted to registered growers. Please sign in or register to book a spray run.'
      );
      this.sprayService.activeTab.set('login');
      return;
    }

    if (this.bookingForm.invalid) return;

    const val = this.bookingForm.getRawValue();
    const advanceAmount = this.currentAdvanceAmount();

    try {
      const result = await this.sprayService.createBookingRequest({
        clientName: val.clientName,
        farmName: val.farmName,
        phone: val.phone,
        email: this.sprayService.currentUser()?.email,
        villageName: val.villageName,
        kanals: val.kanals,
        appleTreeType: val.appleTreeType,
        appleStage: 'Fruit Development (Pea to Walnut Size)',
        appleVariety: val.appleVariety,
        treatmentType: val.treatmentType,
        tankeySizeLiters: val.tankeyCapacityLiters,
        sprayServiceOption: val.sprayServiceOption,
        hosePipeLengthMeters: val.hosePipeLengthMeters,
        targetDate: val.targetDate,
        preferredTimeSlot: val.preferredTimeSlot,
        chemicalProduct: val.chemicalProduct,
        advancePaid: advanceAmount,
        paymentMethod: val.paymentMethod,
        notes: `Orchard booking request. Kanals: ${val.kanals}. Transit: ${this.selectedVillageDistance()} km.`
      });
      this.advanceReceiptJob.set(result.job);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not submit booking request.';
      void this.alert.error('Booking Failed', message);
    }
  }

  async submitReview(): Promise<void> {
    if (this.reviewForm.invalid) return;
    const v = this.reviewForm.value;

    const matchVil = this.sprayService.villages().find(vil => vil.name === v.villageName);
    const dist = matchVil ? matchVil.distanceKm : 1.2;

    try {
      await this.sprayService.addFeedback({
        growerName: v.growerName || this.sprayService.currentUser()?.name || 'Apple Grower',
        villageName: v.villageName || 'Central Village',
        distanceKm: dist,
        appleVariety: v.appleVariety || '',
        rating: 5,
        treatmentDone: v.treatmentDone || 'Apple Scab Fungicide',
        tankeyCount: Number(v.tankeyCount) || 3,
        reviewText: v.reviewText || '',
        yieldImprovementNotes: v.yieldImprovementNotes || '',
        verifiedBookingId: ''
      });
      this.reviewModalOpen.set(false);
      this.reviewForm.reset({
        growerName: this.sprayService.currentUser()?.name || '',
        villageName: this.sprayService.currentUser()?.villageName || '',
        appleVariety: '',
        tankeyCount: 3,
        treatmentDone: '',
        reviewText: '',
        yieldImprovementNotes: ''
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not submit feedback.';
      void this.alert.error('Review Submission Failed', message);
    }
  }

  printReceipt(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
