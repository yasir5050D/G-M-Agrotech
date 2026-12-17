import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Alert } from '../../services/alert';

@Component({
  selector: 'app-dispatch-overview-view', imports: [DatePipe, MatIconModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article class="rounded-xl border border-stone-200 bg-white p-4"><p class="text-xs text-stone-500">Revenue</p><strong class="mt-1 block text-lg text-stone-900">{{ spray.formatInr(spray.totalRevenueInr()) }}</strong><span class="text-xs text-stone-500">{{ advancePercent() }}% advance collected</span></article>
        <article class="rounded-xl border border-stone-200 bg-white p-4"><p class="text-xs text-stone-500">Active runs</p><strong class="mt-1 block text-lg text-stone-900">{{ spray.activeFleetJobsCount() }}</strong><span class="text-xs text-stone-500">{{ spray.pendingQuotesCount() }} quotes waiting</span></article>
        <article class="rounded-xl border border-stone-200 bg-white p-4"><p class="text-xs text-stone-500">Orchards scheduled</p><strong class="mt-1 block text-lg text-stone-900">{{ spray.totalScheduledKanals() }} kanals</strong><span class="text-xs text-stone-500">{{ spray.totalScheduledTankeys() }} tank loads</span></article>
        <article class="rounded-xl border border-stone-200 bg-white p-4"><p class="text-xs text-stone-500">Completed runs</p><strong class="mt-1 block text-lg text-stone-900">{{ spray.totalCompletedJobs() }}</strong><span class="text-xs text-stone-500">{{ spray.availableDrivers().length }} drivers in fleet</span></article>
      </section>
      <section class="grid gap-4 lg:grid-cols-2">
        <article class="rounded-xl border border-stone-200 bg-white p-4">
          <div class="mb-3 flex items-center justify-between"><div><h2 class="font-bold text-stone-900">Daily booking capacity</h2><p class="text-xs text-stone-500">Upcoming dates and open slots</p></div><span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">Max {{ spray.dailyBookingCapacity() }} per day</span></div>
          <div class="divide-y divide-stone-100">@for (day of upcomingDays(); track day.date) { <div class="flex items-center justify-between py-2.5 text-sm"><span class="font-medium text-stone-800">{{ day.date | date:'EEE, d MMM' }}</span><span [class]="day.remainingSlots > 0 ? 'text-emerald-700' : 'text-rose-700'">{{ day.remainingSlots }} open · {{ day.bookedCount }} booked</span></div> }</div>
        </article>
        <article class="rounded-xl border border-stone-200 bg-white p-4">
          <div class="flex items-start justify-between"><div><h2 class="font-bold text-stone-900">Weather at depot</h2><p class="text-xs text-stone-500">{{ spray.liveWeather().locationName }} · {{ spray.liveWeather().source === 'openweathermap' ? 'Live weather' : 'Local weather' }}</p></div><button type="button" (click)="refreshWeather()" [disabled]="spray.weatherLoading()" class="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">{{ spray.weatherLoading() ? 'Updating…' : 'Refresh' }}</button></div>
          <div class="mt-5 grid grid-cols-3 gap-3 text-center"><div class="rounded-lg bg-stone-50 p-3"><span class="block text-xs text-stone-500">Wind</span><strong class="text-sm text-stone-900">{{ spray.liveWeather().windSpeedMph }} mph</strong></div><div class="rounded-lg bg-stone-50 p-3"><span class="block text-xs text-stone-500">Temperature</span><strong class="text-sm text-stone-900">{{ spray.liveWeather().temperatureC }}°C</strong></div><div class="rounded-lg bg-stone-50 p-3"><span class="block text-xs text-stone-500">Humidity</span><strong class="text-sm text-stone-900">{{ spray.liveWeather().humidityPercent }}%</strong></div></div>
        </article>
      </section>
    </div>
  `,
})
export class DispatchOverviewView {
  readonly spray = inject(SprayData); private alert = inject(Alert);
  upcomingDays = computed(() => this.spray.getUpcomingDatesAvailability(5));
  advancePercent = computed(() => { const revenue = this.spray.totalRevenueInr(); return revenue > 0 ? Math.round(this.spray.advancePaidTotalAmount() / revenue * 100) : 0; });
  async refreshWeather(): Promise<void> {
    const weather = await this.spray.fetchRealtimeWeather();
    void this.alert.toast(`Weather updated: ${weather.windSpeedMph} mph wind in ${weather.locationName}`, weather.driftRisk === 'Unsafe' ? 'warning' : 'success');
  }
}
