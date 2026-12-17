import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, computed, effect } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { AppleTreeType, TreatmentType, AppleStage, SprayServiceOption } from '../../models/spray.models';
import { debounceTime, distinctUntilChanged, filter, map, startWith, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-booking-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './booking-modal.html',
  styleUrl: './booking-modal.css',
})
export class BookingModal {
  sprayService = inject(SprayData);
  private alert = inject(Alert);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  errorMessage = signal('');
  isSubmitting = signal(false);
  selectedOrchardId = signal('');
  bookingStep = signal<1 | 2 | 3>(1);

  nextBookingStep(): void {
    if (this.bookingStep() === 1) {
      const required = ['clientName', 'phone', 'farmName', 'villageName', 'kanals', 'appleTreeType'] as const;
      required.forEach((name) => this.bookingForm.controls[name].markAsTouched());
      if (required.some((name) => this.bookingForm.controls[name].invalid)) return;
    }
    this.bookingStep.update((step) => Math.min(3, step + 1) as 1 | 2 | 3);
  }

  previousBookingStep(): void {
    this.bookingStep.update((step) => Math.max(1, step - 1) as 1 | 2 | 3);
  }

  timeSlots = [
    { id: 1, label: 'Early Morning (06:00 - 09:00)', shortName: 'Early Morning', hours: '06:00 - 09:00' },
    { id: 2, label: 'Mid Morning (09:00 - 12:00)', shortName: 'Mid Morning', hours: '09:00 - 12:00' },
    { id: 3, label: 'Early Afternoon (13:00 - 16:00)', shortName: 'Early Afternoon', hours: '13:00 - 16:00' },
    { id: 4, label: 'Late Afternoon (16:00 - 19:00)', shortName: 'Late Afternoon', hours: '16:00 - 19:00' }
  ];

  selectedDate = signal<string>(this.getDefaultDate());

  bookingForm = this.fb.group({
    clientName: ['', Validators.required],
    phone: ['', Validators.required],
    farmName: ['', Validators.required],
    villageName: ['Keller (Main Town & Tehsil HQ)', Validators.required],
    kanals: [12, [Validators.required, Validators.min(1)]],
    appleTreeType: ['Traditional Tall Apple Trees (Large Canopy, 25-30 ft)' as AppleTreeType, Validators.required],
    treatmentType: ['Apple Scab & Black Rot Protective Fungicide' as TreatmentType, Validators.required],
    tankeySizeLiters: [1500, Validators.required],
    sprayServiceOption: ['self_spray' as SprayServiceOption, Validators.required],
    hosePipeLengthMeters: [250, Validators.required],
    preferredTimeSlot: ['Early Morning (06:00 - 09:00)', Validators.required]
  });

  formState = toSignal(this.bookingForm.valueChanges, { initialValue: this.bookingForm.getRawValue() });

  constructor() {
    // React to current user changes or booking prefill
    effect(() => {
      if (!this.sprayService.isLoggedIn()) {
        this.close();
        this.sprayService.activeTab.set('login');
        return;
      }

      const user = this.sprayService.currentUser();
      const prefill = this.sprayService.bookingPrefill();
      this.selectedOrchardId.set(prefill?.orchardId || '');

      if (user) {
        this.bookingForm.patchValue({
          clientName: user.name || '',
          phone: user.phone || '',
          farmName: user.farmName || `${user.name} Apple Orchard`,
          villageName: user.villageName || 'Keller (Main Town & Tehsil HQ)'
        });
      }

      if (prefill?.treatmentType) {
        this.bookingForm.patchValue({ treatmentType: prefill.treatmentType as TreatmentType });
      }

      if (prefill?.tankeySizeLiters) {
        this.bookingForm.patchValue({ tankeySizeLiters: prefill.tankeySizeLiters });
      }

      if (prefill?.sprayServiceOption) {
        this.bookingForm.patchValue({ sprayServiceOption: prefill.sprayServiceOption });
      }

      if (prefill?.targetDate) {
        this.selectedDate.set(prefill.targetDate);
      }

      if (prefill?.orchardId) {
        const orchard = this.sprayService.orchards().find((item) => item.id === prefill.orchardId);
        if (orchard) {
          this.bookingForm.patchValue({
            farmName: orchard.name,
            villageName: orchard.villageName,
            kanals: orchard.areaKanals,
            appleTreeType: orchard.appleTreeType
          });
        }
      }
    });

    this.bookingForm.controls.villageName.valueChanges.pipe(
      startWith(this.bookingForm.controls.villageName.value),
      map((village) => village?.trim() ?? ''),
      filter((village) => village.length > 0),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((village) => this.sprayService.fetchRealtimeWeatherStream(village)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  applyRecommendedSlot(): void {
    this.bookingForm.patchValue({ preferredTimeSlot: 'Early Morning (06:00 - 09:00)' });
  }

  weatherSuggestion = computed(() => {
    const f = this.formState();
    const w = this.sprayService.liveWeather();
    const slot = f.preferredTimeSlot || 'Early Morning (06:00 - 09:00)';
    const treatment = f.treatmentType || '';
    const village = f.villageName || 'Keller';

    let slotAdvice = '';
    const isEarlyMorning = slot.includes('Early Morning');
    const isLateAfternoon = slot.includes('Late Afternoon');

    if (isEarlyMorning) {
      slotAdvice = 'Early morning (06:00 - 09:00) is the agronomically superior window with calmest wind velocity (<5 MPH) and high foliar humidity for maximum chemical absorption.';
    } else if (isLateAfternoon) {
      slotAdvice = 'Late afternoon (16:00 - 19:00) provides declining wind and safe droplet deposition before nightfall.';
    } else {
      slotAdvice = 'Midday window exhibits increased solar heat and thermal updrafts. Consider early morning slot (06:00 - 09:00) to minimize fine droplet mist evaporation.';
    }

    let treatmentAdvice = '';
    if (treatment.includes('Horticultural Mineral Oil')) {
      treatmentAdvice = 'Mineral oil wash: Best applied during early morning drench. Avoid spraying if temperature drops below 5°C (41°F).';
    } else if (treatment.includes('Apple Scab')) {
      treatmentAdvice = 'Scab protective fungicide: Requires dry canopy surface and 2–3 hours of post-application dry weather for full protective film binding.';
    } else if (treatment.includes('Codling Moth') || treatment.includes('Mite')) {
      treatmentAdvice = 'High-pressure canopy wash: Deep canopy coverage requires 30–35 Bar ceramic nozzle spray when wind is below 7 MPH to drench central leader branches.';
    } else {
      treatmentAdvice = 'Foliar spray: Mechanical trolley agitator must circulate continuously during application for uniform dilution.';
    }

    let windAdvice = '';
    let driftStatus: 'Optimal' | 'Caution' | 'Unsafe' = w.driftRisk;
    if (w.windSpeedMph <= 6.5) {
      windAdvice = `Gentle mountain breeze (${w.windSpeedMph} MPH, ${w.windDirection || 'NW'}). Droplet mist will settle cleanly onto apple leaves with negligible boundary drift.`;
    } else if (w.windSpeedMph <= 10) {
      windAdvice = `Moderate wind (${w.windSpeedMph} MPH). High-pressure cone mist may experience slight boundary drift. Early morning or solid-stream nozzle setting advised.`;
    } else {
      windAdvice = `High wind warning (${w.windSpeedMph} MPH). Strong drift hazard. Recommend scheduling early morning slot or selecting an alternate calm date.`;
      driftStatus = 'Unsafe';
    }

    const tempC = w.temperatureC ?? Math.round(((w.temperatureF - 32) * (5 / 9)) * 10) / 10;

    return {
      windAdvice,
      slotAdvice,
      treatmentAdvice,
      driftStatus,
      windSpeedMph: w.windSpeedMph,
      windDirection: w.windDirection,
      humidityPercent: w.humidityPercent,
      temperatureF: w.temperatureF,
      temperatureC: tempC,
      deltaT: w.deltaT,
      location: w.locationName || village
    };
  });

  upcomingDates = computed(() => {
    return this.sprayService.getUpcomingDatesAvailability(14);
  });

  selectedDateAvailability = computed(() => {
    return this.sprayService.getDateAvailability(this.selectedDate());
  });

  activeSprayOption = computed<SprayServiceOption>(() => {
    const opt = this.formState().sprayServiceOption;
    return opt === 'operator_spray' ? 'operator_spray' : 'self_spray';
  });

  activeTankeySize = computed<number>(() => {
    return Number(this.formState().tankeySizeLiters) || 1500;
  });

  selectedVillageDistance = computed(() => {
    const vil = this.formState().villageName;
    const match = this.sprayService.villages().find(v => v.name === vil);
    return match ? match.distanceKm : 1.0;
  });

  calculatedAcres = computed(() => {
    const k = Number(this.formState().kanals) || 12;
    return k / 8.0;
  });

  calculatedTankeys = computed(() => {
    const k = Number(this.formState().kanals) || 12;
    return Math.max(1, Math.ceil(k / 4.5));
  });

  calculatedTotalCost = computed(() => {
    const tankeys = this.calculatedTankeys();
    const ratePerLoad = this.sprayService.getTankeyRate(this.activeTankeySize(), this.activeSprayOption());
    const base = tankeys * ratePerLoad;
    const hoseLen = Number(this.formState().hosePipeLengthMeters) || 250;
    const rc = this.sprayService.rateCard();
    const hose = hoseLen >= 300 ? rc.pipeLabor300mInr : hoseLen >= 200 ? rc.pipeLabor200mInr : 0;
    const dist = this.selectedVillageDistance();
    const mob = dist > rc.freeZoneRadiusKm ? Math.round((dist - rc.freeZoneRadiusKm) * rc.mobilizationPerKmBeyond4Km) : 0;
    return base + hose + mob;
  });

  calculatedAdvance = computed(() => {
    return Math.round(this.calculatedTotalCost() * 0.3);
  });

  pickDate(date: string): void {
    this.selectedDate.set(date);
    void this.sprayService.refreshDateAvailability(date);
  }

  selectOrchard(id: string): void {
    this.selectedOrchardId.set(id);
    const orchard = this.sprayService.orchards().find((item) => item.id === id);
    if (!orchard) return;
    this.bookingForm.patchValue({
      farmName: orchard.name,
      villageName: orchard.villageName,
      kanals: orchard.areaKanals,
      appleTreeType: orchard.appleTreeType
    });
  }

  close(): void {
    this.sprayService.closeBookingModal();
  }

  private getDefaultDate(): string {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().substring(0, 10);
  }

  async onSubmit(): Promise<void> {
    if (!this.sprayService.isLoggedIn()) {
      this.errorMessage.set('You must be signed in as a registered grower to submit bookings.');
      this.close();
      this.sprayService.activeTab.set('login');
      return;
    }

    if (this.bookingForm.invalid) {
      this.bookingForm.markAllAsTouched();
      return;
    }

    const f = this.bookingForm.value;
    const kanals = Number(f.kanals) || 12;
    const weather = this.weatherSuggestion();
    const isUnsafe = weather.driftStatus === 'Unsafe';
    const isDateAvailable = this.selectedDateAvailability().isAvailable;

    const ok = await this.alert.confirm({
      title: isUnsafe ? 'High-Wind Drift Alert Active' : 'Confirm Orchard Spray Booking?',
      text: `${f.farmName} (${kanals} Kanals) in ${f.villageName} on ${this.selectedDate()} (${f.preferredTimeSlot}). Estimated tariff ${this.sprayService.formatInr(this.calculatedTotalCost())} with ${this.sprayService.formatInr(this.calculatedAdvance())} advance deposit.${isUnsafe ? ' Current wind speed is high; consider switching to Early Morning (06:00 - 09:00).' : !isDateAvailable ? ' Note: All 4 slots on this date are booked — your request will be placed on Priority Waitlist.' : ''}`,
      confirmText: isDateAvailable ? 'Confirm & Lock Slot' : 'Join Priority Waitlist',
      cancelText: 'Edit Booking',
      icon: isUnsafe ? 'warning' : 'question'
    });
    if (!ok) return;

    this.errorMessage.set('');
    this.isSubmitting.set(true);

    let res;
    try {
      res = await this.sprayService.createBookingRequest({
        clientName: (f.clientName || '').trim(),
        farmName: (f.farmName || '').trim(),
        phone: (f.phone || '').trim(),
        email: this.sprayService.currentUser()?.email || '',
        villageName: f.villageName || 'Keller (Main Town & Tehsil HQ)',
        targetDate: this.selectedDate(),
        preferredTimeSlot: f.preferredTimeSlot || 'Early Morning (06:00 - 09:00)',
        kanals,
        appleTreeType: (f.appleTreeType as AppleTreeType) || 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
        appleStage: 'Fruit Development (Pea to Walnut Size)' as AppleStage,
        appleVariety: 'Red Delicious & Kulu Delicious',
        tankeySizeLiters: Number(f.tankeySizeLiters) || 1500,
        sprayServiceOption: this.activeSprayOption(),
        hosePipeLengthMeters: Number(f.hosePipeLengthMeters) || 250,
        treatmentType: (f.treatmentType as TreatmentType) || 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: (f.treatmentType as string) || 'Apple Scab & Protective Fungicide',
        paymentMethod: 'UPI / Instant Bank Pay',
        advancePaid: this.calculatedAdvance(),
        notes: `Direct dialog booking (${this.sprayService.getSprayOptionLabel(this.activeSprayOption())}). Daily Slot requested for ${this.selectedDate()}.`
        ,orchardId: this.selectedOrchardId() || undefined
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not confirm booking. Please try again.';
      this.errorMessage.set(message);
      void this.alert.error('Booking Failed', message);
    } finally {
      this.isSubmitting.set(false);
    }

    if (res && res.job) {
      this.close();
      if (this.sprayService.currentUserRole() === 'GROWER') {
        this.sprayService.activeTab.set('grower-bookings');
      }
      void this.alert.toast(
        res.isAvailable ? `Slot #${res.job.slotNumber || 1} locked for ${res.job.targetDate}` : `Added to Priority Waitlist for ${res.job.targetDate}`,
        res.isAvailable ? 'success' : 'warning'
      );
    } else {
      this.errorMessage.set('Could not confirm booking. Please try again or select another date.');
      void this.alert.error('Booking Failed', 'Could not confirm booking. Please try again or select another date.');
    }
  }
}
