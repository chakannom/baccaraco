// SPDX-License-Identifier: MIT
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableView } from '../table-view';

@Component({
  selector: 'app-round-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './round-history.component.html',
  styleUrl: './round-history.component.scss',
})
export class RoundHistoryComponent extends TableView {}
