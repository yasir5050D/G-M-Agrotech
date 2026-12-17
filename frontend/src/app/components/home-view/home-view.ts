import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { SprayServiceOption } from '../../models/spray.models';
import { Card3d } from '../../directives/card-3d';
import { PaginationBar } from '../pagination-bar/pagination-bar';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-home-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule, Card3d, PaginationBar],
  templateUrl: './home-view.html',
  styleUrl: './home-view.css',
})
export class HomeView {
  sprayService = inject(SprayData);
  private api = inject(ApiService);
  selectedSprayOption = signal<SprayServiceOption>('self_spray');
  feedbackPage = signal(1);
  feedbackPageSize = signal(3);
  feedbackResult = toSignal(toObservable(computed(() => ({ page: this.feedbackPage(), pageSize: this.feedbackPageSize() }))).pipe(switchMap(query => this.api.getFeedbacks(query)), map(response => ({ rows: response.feedbacks.map(item => this.sprayService.mapBackendFeedback(item)), total: response.pagination?.total ?? response.feedbacks.length })), catchError(() => of({ rows: [], total: 0 }))), { initialValue: { rows: [], total: 0 } });
  paginatedFeedback = computed(() => this.feedbackResult().rows);

  onFeedbackPageSizeChange(size: number): void {
    this.feedbackPageSize.set(size);
    this.feedbackPage.set(1);
  }
}
