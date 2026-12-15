import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-pagination-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './pagination-bar.html',
  styleUrl: './pagination-bar.css',
})
export class PaginationBar {
  totalItems = input.required<number>();
  currentPage = input.required<number>();
  pageSize = input.required<number>();
  pageSizeOptions = input<number[]>([5, 10, 20, 50]);
  itemLabel = input<string>('records');
  compact = input<boolean>(false);
  selectId = input<string>('page-size-select');

  pageChange = output<number>();
  pageSizeChange = output<number>();

  totalPages = computed(() => {
    const size = Math.max(1, this.pageSize());
    return Math.max(1, Math.ceil(this.totalItems() / size));
  });

  safePage = computed(() => {
    return Math.min(Math.max(1, this.currentPage()), this.totalPages());
  });

  startIndex = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.safePage() - 1) * this.pageSize() + 1;
  });

  endIndex = computed(() => {
    return Math.min(this.totalItems(), this.safePage() * this.pageSize());
  });

  visiblePages = computed(() => {
    const total = this.totalPages();
    const cur = this.safePage();
    const maxButtons = 5;
    let start = Math.max(1, cur - Math.floor(maxButtons / 2));
    const end = Math.min(total, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    const pages: number[] = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  });

  goToPage(page: number): void {
    const clamped = Math.min(Math.max(1, page), this.totalPages());
    this.pageChange.emit(clamped);
  }

  onPageSizeChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value) || 5;
    this.pageSizeChange.emit(val);
  }
}
