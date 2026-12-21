// SPDX-License-Identifier: MIT
import { Component, ElementRef, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableView } from '../table-view';
import { PlayingCardComponent } from '../../../shared/card/playing-card.component';
@Component({
  selector: 'app-card-table',
  standalone: true,
  imports: [CommonModule, PlayingCardComponent],
  templateUrl: './card-table.component.html',
  styleUrl: './card-table.component.scss',
})
export class CardTableComponent extends TableView {
  private readonly cardTable = viewChild<ElementRef<HTMLElement>>('cardTable');
  reveal(): void {
    const table = this.cardTable()?.nativeElement;
    if (!table) return;
    const bounds = table.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      table.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
}
