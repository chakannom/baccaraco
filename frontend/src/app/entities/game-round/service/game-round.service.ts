// SPDX-License-Identifier: MIT
import { Injectable, inject } from '@angular/core';
import { AccountService } from '../../../core/auth/account.service';
import { BetType, WagerLine, GameRound, TableState, Page, ChipTransaction } from '../../../core/model/api.model';

@Injectable({ providedIn: 'root' })
export class GameRoundService {
  private readonly account = inject(AccountService);
  state(): Promise<TableState> {
    return this.account.request('GET', '/api/table');
  }
  rounds(page: number): Promise<Page<GameRound>> {
    return this.account.request('GET', `/api/rounds?page=${page}&size=20`);
  }
  ledger(page: number): Promise<Page<ChipTransaction>> {
    return this.account.request('GET', `/api/ledger?page=${page}&size=20`);
  }
  reserve(bet: BetType, stake: number): Promise<GameRound> {
    return this.submit({ bet, stake });
  }
  reserveMany(wagers: WagerLine[]): Promise<GameRound> {
    const ordered = wagers.map(w => ({ ...w })).sort((a, b) => a.bet.localeCompare(b.bet));
    return this.submit({ wagers: ordered });
  }
  private async submit(input: { bet?: BetType; stake?: number; wagers?: WagerLine[] }): Promise<GameRound> {
    const key = `baccaraco.command.${this.account.user()?.name}`;
    let command: (typeof input & { command: string }) | null = null;
    try {
      command = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    } catch {
      sessionStorage.removeItem(key);
    }
    const { command: previousId, ...previous } = command ?? { command: '' };
    if (!previousId || JSON.stringify(previous) !== JSON.stringify(input)) command = { ...input, command: crypto.randomUUID() };
    sessionStorage.setItem(key, JSON.stringify(command));
    const round = await this.account.request<GameRound>('POST', '/api/wagers', command);
    sessionStorage.removeItem(key);
    return round;
  }
  deal(id: string): Promise<GameRound> {
    return this.account.request('POST', `/api/wagers/${encodeURIComponent(id)}/deal`);
  }
  cancel(id: string): Promise<GameRound> {
    return this.account.request('POST', `/api/wagers/${encodeURIComponent(id)}/cancel`);
  }
  refill(): Promise<TableState> {
    return this.account.request('POST', '/api/refill', { command: crypto.randomUUID() });
  }
}
