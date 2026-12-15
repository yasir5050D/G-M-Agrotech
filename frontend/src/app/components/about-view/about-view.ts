import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { Card3d } from '../../directives/card-3d';

@Component({
  selector: 'app-about-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule, Card3d],
  templateUrl: './about-view.html',
  styleUrl: './about-view.css',
})
export class AboutView {
  sprayService = inject(SprayData);
}
