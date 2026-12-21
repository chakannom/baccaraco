// SPDX-License-Identifier: MIT
import { Injectable, signal } from '@angular/core';
import { GameRound, Page, TableState } from '../../core/model/api.model';

/** State shared by wagering and presentation for this table page only. */
@Injectable()
export class TableStateStore {
  readonly table = signal<TableState | null>(null);
  readonly dealing = signal(false);
  readonly history = signal<Page<GameRound>>({ items: [], total: 0, page: 0, size: 20 });
}
