// SPDX-License-Identifier: MIT
import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import { PageBase } from '../../layouts/main/page-base';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { BetType, GameRound, WagerLine } from '../../core/model/api.model';
import { TableStateStore } from './table-state';
import { CardPresentationService } from './card-presentation.service';

@Injectable()
export class TableWageringService extends PageBase {
  private readonly games = inject(GameRoundService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = inject(TableStateStore);
  private readonly cards = inject(CardPresentationService);
  readonly dealing = this.state.dealing;
  beforePresent: () => void = () => {};

  private async presentResult(round: GameRound): Promise<void> {
    if (await this.cards.present(round, this.beforePresent)) {
      // Publish settlement only after the last card lands.
      this.table.update(state => (state ? { ...state, balance: round.balance, pending: null, previous: round } : state));
      this.dealing.set(false);
      this.cards.announceResult(round);
    }
  }
  readonly chipValues = [1, 5, 25, 100, 500, 2500];
  readonly selectedChip = signal(1);
  readonly wagerStack = signal<number[]>([]);
  readonly multipleWagers = signal(false);
  readonly draftWagers = signal<WagerLine[]>([]);
  readonly table = this.state.table;
  readonly history = this.state.history;
  readonly choices: { value: BetType; label: string; profit: string }[] = [
    { value: 'PLAYER', label: '플레이어', profit: '1 : 1' },
    { value: 'BANKER', label: '뱅커', profit: '0.95 : 1' },
    { value: 'TIE', label: '타이', profit: '8 : 1' },
    { value: 'PLAYER_PAIR', label: '플레이어 페어', profit: '11 : 1' },
    { value: 'BANKER_PAIR', label: '뱅커 페어', profit: '11 : 1' },
    { value: 'EITHER_PAIR', label: '어느 쪽이든 페어', profit: '5 : 1' },
    { value: 'PERFECT_PAIR', label: '퍼펙트 페어', profit: '25 : 1' },
  ];
  bet: BetType = 'PLAYER';
  stake = 0;
  async initialize(): Promise<void> {
    await this.perform(async () => {
      if (await this.account.restore()) await this.reload();
    });
  }
  async reload(recoverRoundId?: string): Promise<void> {
    const [state, history] = await Promise.all([this.games.state(), this.games.rounds(this.history().page)]);
    if (this.destroyRef.destroyed) return;
    if (recoverRoundId && state.previous?.id === recoverRoundId && state.previous.status === 'SETTLED') {
      await this.presentResult(state.previous);
      if (this.destroyRef.destroyed || !this.account.user()) return;
    }
    if (this.cards.presentation() && state.previous?.id !== this.cards.presentation()!.round.id) this.cards.cancelPresentation();
    this.table.set(state);
    this.history.set(history);
  }
  canReserve(): boolean {
    return (
      !this.busy() && !this.table()?.pending && Number.isSafeInteger(this.stake) && this.stake >= 1 && this.stake <= this.availableStake()
    );
  }
  draftTotal(): number {
    return this.draftWagers().reduce((sum, wager) => sum + wager.stake, 0);
  }
  private availableStake(): number {
    return Math.min(this.table()?.balance ?? 0, 100000) - this.draftTotal();
  }
  setMultiple(enabled: boolean): void {
    if (this.busy() || this.table()?.pending || this.draftWagers().length) return;
    this.multipleWagers.set(enabled);
  }
  removeDraft(bet: BetType): void {
    if (this.busy() || this.table()?.pending) return;
    this.draftWagers.update(lines => lines.filter(line => line.bet !== bet));
  }
  canDealDraft(): boolean {
    return (
      !this.busy() &&
      !this.table()?.pending &&
      this.stake === 0 &&
      this.draftTotal() >= 1 &&
      this.draftTotal() <= Math.min(this.table()?.balance ?? 0, 100000)
    );
  }
  async dealDraft(): Promise<void> {
    if (this.stake > 0 && !this.busy() && !this.table()?.pending) {
      this.message.set('담기 전 금액의 베팅 종류를 선택하거나 금액을 비운 뒤 배부하세요.');
      return;
    }
    if (!this.canDealDraft()) return;
    await this.playWagers(this.draftWagers());
  }
  clearUnassignedWager(): void {
    if (this.busy() || this.table()?.pending) return;
    this.stake = 0;
    this.wagerStack.set([]);
    this.message.set('');
  }
  selectChip(value: number): void {
    if (!this.busy() && !this.table()?.pending && this.chipValues.includes(value)) this.selectedChip.set(value);
  }
  private adjustWager(next: number): void {
    if (this.busy() || this.table()?.pending || !this.table()) return;
    if (!Number.isSafeInteger(next) || next < 0 || next > this.availableStake()) {
      this.failed.set(true);
      this.message.set('보유 칩 또는 테이블 한도를 초과할 수 없습니다.');
      return;
    }
    if (next === this.stake) return;
    this.wagerStack.update(values => [...values, this.stake]);
    this.stake = next;
    this.message.set('');
  }
  addChip(): void {
    this.adjustWager(this.stake + this.selectedChip());
  }
  doubleWager(): void {
    this.adjustWager(this.stake * 2);
  }
  undoWager(): void {
    if (this.busy() || this.table()?.pending || !this.wagerStack().length) return;
    const previous = this.wagerStack();
    this.stake = previous[previous.length - 1];
    this.wagerStack.set(previous.slice(0, -1));
    this.message.set('');
  }
  private clearWager(): void {
    this.stake = 0;
    this.wagerStack.set([]);
    this.draftWagers.set([]);
  }
  async placeWager(bet: BetType): Promise<void> {
    if (!this.canReserve()) return;
    this.bet = bet;
    if (this.multipleWagers()) {
      this.draftWagers.update(lines => {
        const existing = lines.find(line => line.bet === bet);
        return existing
          ? lines.map(line => (line.bet === bet ? { ...line, stake: line.stake + this.stake } : line))
          : [...lines, { bet, stake: this.stake }];
      });
      this.stake = 0;
      this.wagerStack.set([]);
      this.message.set('');
      return;
    }
    await this.playWagers([{ bet, stake: this.stake }]);
  }
  private async playWagers(wagers: WagerLine[]): Promise<void> {
    await this.perform(async () => {
      this.cards.dismissResultToast();
      this.cards.cancelPresentation();
      this.dealing.set(true);
      let reserved: GameRound | null = null;
      try {
        reserved = this.multipleWagers() ? await this.games.reserveMany(wagers) : await this.games.reserve(wagers[0].bet, wagers[0].stake);
        this.table.update(state => (state ? { ...state, balance: reserved!.balance, pending: reserved } : state));
        if (this.destroyRef.destroyed) return;
        const settled = await this.games.deal(reserved.id);
        if (this.destroyRef.destroyed) return;
        await this.presentResult(settled);
        if (this.destroyRef.destroyed) return;
        this.clearWager();
        await this.reload();
      } catch (failure) {
        if (this.destroyRef.destroyed) return;
        try {
          await this.reload(reserved?.id);
          if (reserved && this.table()?.previous?.id === reserved.id && this.table()?.previous?.status === 'SETTLED') {
            await this.presentResult(this.table()!.previous!);
            if (this.destroyRef.destroyed) return;
            this.clearWager();
            return;
          }
        } catch {
          /* Keep the last known reservation available for recovery. */
        }
        throw failure;
      } finally {
        this.dealing.set(false);
      }
    });
  }
  async finish(cancel: boolean): Promise<void> {
    const pending = this.table()?.pending;
    if (!pending) return;
    await this.perform(async () => {
      this.cards.dismissResultToast();
      this.cards.cancelPresentation();
      this.dealing.set(!cancel);
      try {
        const result = cancel ? await this.games.cancel(pending.id) : await this.games.deal(pending.id);
        if (this.destroyRef.destroyed) return;
        if (!cancel) await this.presentResult(result);
        if (this.destroyRef.destroyed) return;
        this.clearWager();
        await this.reload();
      } catch (failure) {
        if (!this.destroyRef.destroyed) {
          try {
            await this.reload(cancel ? undefined : pending.id);
            const completed = this.table()?.previous;
            if (!cancel && completed?.id === pending.id && completed.status === 'SETTLED') await this.presentResult(completed);
          } catch {
            /* A retry remains safe. */
          }
        }
        throw failure;
      } finally {
        this.dealing.set(false);
      }
    });
  }
  override async refill(): Promise<void> {
    await this.perform(async () => {
      this.table.set(await this.games.refill());
      await this.reload();
    });
  }
  async historyPage(direction: number): Promise<void> {
    await this.perform(async () => this.history.set(await this.games.rounds(this.history().page + direction)));
  }
  refillAvailableAt(): Date | null {
    const timestamp = Date.parse(this.table()?.refillAt ?? '');
    return timestamp > 0 ? new Date(timestamp) : null;
  }
}
