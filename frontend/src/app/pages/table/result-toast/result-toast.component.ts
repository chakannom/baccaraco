// SPDX-License-Identifier: MIT
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableView } from '../table-view';

@Component({
  selector: 'app-result-toast',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './result-toast.component.html',
  styleUrl: './result-toast.component.scss',
})
export class ResultToastComponent extends TableView {}
