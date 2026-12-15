import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SprayData } from '../../services/spray-data';
import { SprayServiceOption } from '../../models/spray.models';
import { Card3d } from '../../directives/card-3d';

@Component({
  selector: 'app-home-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule, Card3d],
  templateUrl: './home-view.html',
  styleUrl: './home-view.css',
})
export class HomeView {
  sprayService = inject(SprayData);
  selectedSprayOption = signal<SprayServiceOption>('self_spray');
}
