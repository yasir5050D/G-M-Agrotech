import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { SprayServiceOption } from '../../models/spray.models';
import { Card3d } from '../../directives/card-3d';
import { PaginationBar } from '../pagination-bar/pagination-bar';

@Component({
  selector: 'app-home-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule, Card3d, PaginationBar],
  templateUrl: './home-view.html',
  styleUrl: './home-view.css',
})
export class HomeView {
  sprayService = inject(SprayData);
  selectedSprayOption = signal<SprayServiceOption>('self_spray');
  feedbackPage = signal(1);
  feedbackPageSize = signal(3);
  paginatedFeedback = computed(() => {
    const start = (this.feedbackPage() - 1) * this.feedbackPageSize();
    return this.sprayService.feedbacks().slice(start, start + this.feedbackPageSize());
  });

  onFeedbackPageSizeChange(size: number): void {
    this.feedbackPageSize.set(size);
    this.feedbackPage.set(1);
  }
}
