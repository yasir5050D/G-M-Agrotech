import { ChangeDetectionStrategy, Component, effect, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';
import { SprayJob, JobStatus, EquipmentType } from '../../models/spray.models';
import { AdminGrowersView } from '../admin-growers-view/admin-growers-view';
import { AdminUsersView } from '../admin-users-view/admin-users-view';
import { AdminRolesView } from '../admin-roles-view/admin-roles-view';
import { AdminOnboardView } from '../admin-onboard-view/admin-onboard-view';
import { DispatchOverviewView } from '../dispatch-overview-view/dispatch-overview-view';
import { DispatchBookingsView } from '../dispatch-bookings-view/dispatch-bookings-view';

@Component({
  selector: 'app-dispatch-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, AdminGrowersView, AdminUsersView, AdminRolesView, AdminOnboardView, DispatchOverviewView, DispatchBookingsView],
  templateUrl: './dispatch-view.html',
  styleUrl: './dispatch-view.css',
})
export class DispatchView {
  activeSection = signal<'overview' | 'bookings' | 'growers' | 'users' | 'roles' | 'onboard'>('overview');
  sprayService = inject(SprayData);
  private router = inject(Router);
  private alert = inject(Alert);

  constructor() {
    effect(() => {
      const routeSection: Record<string, 'growers' | 'users' | 'roles' | 'onboard'> = {
        'admin-growers': 'growers',
        'admin-users': 'users',
        'admin-roles': 'roles',
        'admin-onboard': 'onboard'
      };
      const route = this.sprayService.activeTab();
      if (routeSection[route]) {
        this.activeSection.set(routeSection[route]);
      } else if (route === 'dispatch') {
        this.activeSection.set('overview');
      } else if (route === 'dispatch-bookings') {
        this.activeSection.set('bookings');
      }
    });

  }

  activeComplianceJob = signal<SprayJob | null>(null);
  newJobModalOpen = signal(false);

  isManagementPage = computed(() => ['growers', 'users', 'roles', 'onboard'].includes(this.activeSection()));

  // Executive Dashboard Metrics
  totalAccountsCount = computed(() => this.sprayService.getAllKnownUsers().filter(user => user.role.toUpperCase() !== 'GROWER').length);

  openAdminSection(section: 'admin-growers' | 'admin-users' | 'admin-roles' | 'admin-onboard'): void {
    void this.router.navigateByUrl(`/${section}`);
  }

  newJobForm = new FormGroup({
    clientName: new FormControl('Ghulam Nabi', { nonNullable: true, validators: [Validators.required] }),
    farmName: new FormControl('Nabi Apple Block', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('+91 94191 88776', { nonNullable: true, validators: [Validators.required] }),
    villageName: new FormControl('Keller (Main Town & Tehsil HQ)', { nonNullable: true, validators: [Validators.required] }),
    kanals: new FormControl<number>(12, { nonNullable: true, validators: [Validators.min(1)] }),
    equipmentType: new FormControl<EquipmentType>('Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)', { nonNullable: true }),
    targetDate: new FormControl(new Date().toISOString().substring(0, 10), { nonNullable: true, validators: [Validators.required] }),
    advanceTaken: new FormControl(false, { nonNullable: true }),
    advanceAmount: new FormControl<number>(0, { nonNullable: true, validators: [Validators.min(0)] }),
    paymentMethod: new FormControl<'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher'>('UPI / Instant Bank Pay', { nonNullable: true }),
    chemicalProduct: new FormControl('Mancozeb 75% WP + Captan Protective Mix')
  });

  async changeJobStatus(job: SprayJob, event: Event): Promise<void> {
    const selectEl = event.target as HTMLSelectElement;
    const nextStatus = selectEl.value as JobStatus;
    if (nextStatus === job.status) return;

    const ok = await this.alert.confirm({
      title: `Update ${job.bookingNumber || job.id} status?`,
      text: `Change dispatch status for ${job.farmName} (${job.clientName}) from "${job.status}" to "${nextStatus}"?`,
      confirmText: 'Update Status',
      cancelText: 'Keep Current',
      icon: nextStatus === 'Waitlist (Capacity Full)' ? 'warning' : 'question'
    });

    if (!ok) {
      selectEl.value = job.status;
      return;
    }

    try {
      await this.sprayService.updateJobStatus(job.id, nextStatus);
      void this.alert.toast(`${job.bookingNumber || job.id} status set to ${nextStatus}`, 'success');
    } catch (error) {
      selectEl.value = job.status;
      const message = error instanceof Error ? error.message : 'Could not update booking status.';
      void this.alert.error('Status Update Failed', message);
    }
  }

  async deleteJob(job: SprayJob): Promise<void> {
    const ok = await this.alert.confirm({
      danger: true,
      title: `Delete dispatch ${job.bookingNumber || job.id}?`,
      text: `Permanently delete ${job.farmName} (${job.clientName}, ${job.villageName}) from dispatch records? This cannot be undone.`,
      confirmText: 'Delete Record',
      cancelText: 'Cancel'
    });
    if (!ok) return;

    try {
      await this.sprayService.deleteJob(job.id);
      void this.alert.toast(`Deleted booking ${job.bookingNumber || job.id}`, 'info');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not delete booking.';
      void this.alert.error('Delete Failed', message);
    }
  }

  openComplianceLog(job: SprayJob): void {
    this.activeComplianceJob.set(job);
  }

  printComplianceLog(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  async submitNewJob(): Promise<void> {
    if (this.newJobForm.invalid) return;
    const val = this.newJobForm.value;
    if (val.advanceTaken && !(Number(val.advanceAmount) > 0)) {
      await this.alert.error('Advance Amount Required', 'Enter the amount received, or leave Advance received unchecked.');
      return;
    }

    const matchVil = this.sprayService.villages().find(v => v.name === val.villageName);
    const dist = matchVil ? matchVil.distanceKm : 1.5;
    const kanals = val.kanals || 12;
    const acres = kanals / 8.0;
    const tankeysReq = Math.max(1, Math.ceil(kanals / 4.5));
    const rc = this.sprayService.rateCard();
    const est = tankeysReq * (rc.ratePer1500LTankeyInr || 2625);
    const adv = val.advanceTaken ? Number(val.advanceAmount) || 0 : 0;

    const ok = await this.alert.confirm({
      title: 'Create Orchard Dispatch?',
      text: `Schedule ${val.farmName} (${kanals} Kanals, ${tankeysReq} tankeys) in ${val.villageName} for ${val.targetDate} at ${this.sprayService.formatInr(est)}?`,
      confirmText: 'Create Dispatch',
      cancelText: 'Review',
      icon: 'question'
    });
    if (!ok) return;

    try {
      const created = await this.sprayService.createBookingRequest({
        clientName: val.clientName || '',
        farmName: val.farmName || '',
        phone: val.phone || '',
        email: '',
        villageName: val.villageName || '',
        kanals,
        appleTreeType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
        appleStage: 'Fruit Development (Pea to Walnut Size)',
        appleVariety: 'Kulu & Red Delicious',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        tankeySizeLiters: 1500,
        hosePipeLengthMeters: 200,
        targetDate: val.targetDate || new Date().toISOString().substring(0, 10),
        preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
        chemicalProduct: val.chemicalProduct || 'Mancozeb 75% WP + Captan',
        advancePaid: adv,
        paymentMethod: val.paymentMethod
      });
      this.newJobModalOpen.set(false);
      await this.alert.success(
        'Orchard Dispatch Scheduled',
        `Booking ${created.job.bookingNumber || created.job.id} created for ${created.job.farmName} in ${created.job.villageName} on ${created.job.targetDate}.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create dispatch.';
      await this.alert.error('Dispatch Failed', message);
    }
  }
}
