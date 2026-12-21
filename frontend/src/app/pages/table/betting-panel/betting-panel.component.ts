// SPDX-License-Identifier: MIT
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableView } from '../table-view';
@Component({
  selector: 'app-betting-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './betting-panel.component.html',
  styleUrl: './betting-panel.component.scss',
})
export class BettingPanelComponent extends TableView {}
