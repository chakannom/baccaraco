// SPDX-License-Identifier: MIT
import { Component, DestroyRef, ElementRef, OnInit, inject, signal, effect, viewChild } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { LanguageSelectorComponent } from '../../shared/language-selector/language-selector.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AccountService } from '../../core/auth/account.service';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { PlayingCardComponent } from '../../shared/card/playing-card.component';
import {
  AdminAudit,
  AdminSummary,
  AdminUser,
  BetType,
  ChipTransaction,
  GameRound,
  Page,
  TableState,
  WagerLine,
} from '../../core/model/api.model';

type Hand = 'player' | 'banker';
interface CardPresentation {
  round: GameRound;
  sequence: number;
  landed: Record<Hand, boolean[]>;
}

const emptyPage = <T>(): Page<T> => ({ items: [], total: 0, page: 0, size: 20 });
@Component({
  selector: 'app-main',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PlayingCardComponent, LanguageSelectorComponent],
  templateUrl: './main.component.html',
  styleUrl: './main.component.scss',
})
export class MainComponent implements OnInit {
  readonly account = inject(AccountService);
  readonly i18n = inject(LanguageService);
  readonly ledgerCheck = signal<{ name: string; balance: number; ledgerBalance: number; consistent: boolean } | null>(null);
  t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.text(key, params);
  }
  private readonly games = inject(GameRoundService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  readonly screen: string = inject(ActivatedRoute).snapshot.data['screen'];
  readonly busy = signal(false);
  readonly dealing = signal(false);
  readonly resultToast = signal<GameRound | null>(null);
  readonly presentation = signal<CardPresentation | null>(null);
  private readonly cardTable = viewChild<ElementRef<HTMLElement>>('cardTable');
  private readonly motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  private presentationSequence = 0;
  private completePresentation?: (finished: boolean) => void;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private announcedRound: string | null = null;

  constructor() {
    effect(() => {
      if (!this.account.user()) {
        this.cancelPresentation();
        this.dismissResultToast();
      }
    });
    const motionChanged = () => {
      if (this.motionPreference.matches) this.finishWithoutMotion();
    };
    this.motionPreference.addEventListener('change', motionChanged);
    this.destroyRef.onDestroy(() => {
      this.motionPreference.removeEventListener('change', motionChanged);
      this.cancelPresentation();
      this.dismissResultToast();
    });
  }

  dismissResultToast(): void {
    if (this.toastTimer !== undefined) clearTimeout(this.toastTimer);
    this.toastTimer = undefined;
    this.resultToast.set(null);
  }

  private announceResult(round: GameRound): void {
    if (round.status !== 'SETTLED' || !['PLAYER', 'BANKER', 'TIE'].includes(round.winner ?? '') || this.announcedRound === round.id) return;
    this.dismissResultToast();
    this.announcedRound = round.id;
    this.resultToast.set(round);
    this.toastTimer = setTimeout(() => this.dismissResultToast(), 5000);
  }

  private cancelPresentation(): void {
    const complete = this.completePresentation;
    this.completePresentation = undefined;
    this.presentation.set(null);
    complete?.(false);
  }

  private finishWithoutMotion(): void {
    this.presentation.update(current =>
      current
        ? {
            ...current,
            landed: { player: current.round.player.map(() => true), banker: current.round.banker.map(() => true) },
          }
        : null,
    );
    this.resolvePresentation();
  }

  private resolvePresentation(): void {
    const current = this.presentation();
    if (!current || !current.landed.player.every(Boolean) || !current.landed.banker.every(Boolean)) return;
    const complete = this.completePresentation;
    this.completePresentation = undefined;
    complete?.(true);
  }

  private async presentResult(round: GameRound): Promise<void> {
    if (round.status !== 'SETTLED' || this.announcedRound === round.id || this.destroyRef.destroyed) return;
    this.cancelPresentation();
    this.revealTable();
    const finished = await new Promise<boolean>(complete => {
      this.completePresentation = complete;
      this.presentation.set({
        round,
        sequence: ++this.presentationSequence,
        landed: { player: round.player.map(() => false), banker: round.banker.map(() => false) },
      });
      if (this.motionPreference.matches) this.finishWithoutMotion();
      else this.resolvePresentation();
    });
    if (finished && !this.destroyRef.destroyed && this.account.user()) {
      // Keep the reservation balance until every card has been revealed.
      this.table.update(state => (state ? { ...state, balance: round.balance, pending: null, previous: round } : state));
      this.dealing.set(false);
      this.announceResult(round);
    }
  }

  cardsFor(side: string): GameRound['player'] {
    const hand: Hand = side === 'player' ? 'player' : 'banker';
    return this.presentation()?.round[hand] ?? (this.dealing() ? [] : (this.table()?.previous?.[hand] ?? []));
  }

  cardDelay(side: string, index: number): number {
    const playerCount = this.cardsFor('player').length;
    const bankerCount = this.cardsFor('banker').length;
    const order = side === 'player' ? index + Math.min(index, bankerCount) : index + Math.min(index + 1, playerCount);
    return order * 450;
  }

  cardKey(index: number): string {
    return `${this.presentation()?.sequence ?? 'history'}:${this.presentation()?.round.id ?? this.table()?.previous?.id}:${index}`;
  }

  displayedScore(side: string): number | null {
    const hand: Hand = side === 'player' ? 'player' : 'banker';
    const current = this.presentation();
    if (current) {
      const landed = current.round[hand].filter((_, index) => current.landed[hand][index]);
      return landed.length ? this.handTotal(landed) : null;
    }
    const cards = this.cardsFor(hand);
    return cards.length ? this.handTotal(cards) : null;
  }

  cardLanded(side: string, index: number, event: Event): void {
    const animation = event as AnimationEvent;
    const element = event.currentTarget as HTMLElement;
    const current = this.presentation();
    if (
      !current ||
      event.target !== element ||
      !animation.animationName?.endsWith('deal-from-top') ||
      element.dataset['presentation'] !== String(current.sequence)
    )
      return;
    const hand: Hand = side === 'player' ? 'player' : 'banker';
    if (index < 0 || index >= current.landed[hand].length || current.landed[hand][index]) return;
    this.presentation.set({
      ...current,
      landed: {
        ...current.landed,
        [hand]: current.landed[hand].map((value, cardIndex) => cardIndex === index || value),
      },
    });
    this.resolvePresentation();
  }

  winnerTitle(winner: string | null): string {
    return this.t(winner === 'PLAYER' ? '플레이어 승리!' : winner === 'BANKER' ? '뱅커 승리!' : '무승부!');
  }
  private revealTable(): void {
    const table = this.cardTable()?.nativeElement;
    if (!table) return;
    const bounds = table.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      table.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  chipUnit(amount: number): string {
    return this.i18n.language() === 'en' ? (Math.abs(amount) === 1 ? 'chip' : 'chips') : '칩';
  }
  roundResultTitle(round: GameRound): string {
    if (round.status === 'SETTLED' && round.bet === 'MULTIPLE' && round.returned === round.stake) {
      return this.t('손익 없음');
    }
    return this.t(round.status === 'RESERVED' ? 'PENDING' : (round.result ?? 'CANCELLED'));
  }

  readonly chipValues = [1, 5, 25, 100, 500, 2500];
  readonly selectedChip = signal(1);
  readonly wagerStack = signal<number[]>([]);
  readonly multipleWagers = signal(false);
  readonly draftWagers = signal<WagerLine[]>([]);
  readonly message = signal('');
  readonly failed = signal(false);
  readonly table = signal<TableState | null>(null);
  readonly history = signal<Page<GameRound>>(emptyPage());
  readonly transactions = signal<Page<ChipTransaction>>(emptyPage());
  readonly users = signal<Page<AdminUser>>(emptyPage());
  readonly audits = signal<AdminAudit[]>([]);
  readonly summary = signal<AdminSummary | null>(null);
  readonly choices: { value: BetType; label: string; profit: string }[] = [
    { value: 'PLAYER', label: '플레이어', profit: '1 : 1' },
    { value: 'BANKER', label: '뱅커', profit: '0.95 : 1' },
    { value: 'TIE', label: '타이', profit: '8 : 1' },
    { value: 'PLAYER_PAIR', label: '플레이어 페어', profit: '11 : 1' },
    { value: 'BANKER_PAIR', label: '뱅커 페어', profit: '11 : 1' },
    { value: 'EITHER_PAIR', label: '어느 쪽이든 페어', profit: '5 : 1' },
    { value: 'PERFECT_PAIR', label: '퍼펙트 페어', profit: '25 : 1' },
  ];
  name = '';
  password = '';
  recovery = '';
  replacement = '';
  current = '';
  bet: BetType = 'PLAYER';
  stake = 0;
  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      if (!(await this.account.restore())) return;
      if (['login', 'register', 'recover'].includes(this.screen)) {
        await this.router.navigateByUrl('/table');
        return;
      }
      await this.reload();
    });
  }
  async perform(work: () => Promise<unknown>, success = ''): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.ledgerCheck.set(null);
    this.failed.set(false);
    try {
      await work();
      if (success) this.message.set(success);
    } catch (failure: any) {
      this.failed.set(true);
      this.message.set(this.i18n.errorKey(failure));
    } finally {
      this.busy.set(false);
    }
  }
  async reload(recoverRoundId?: string): Promise<void> {
    const [state, history] = await Promise.all([this.games.state(), this.games.rounds(this.history().page)]);
    if (this.destroyRef.destroyed) return;
    if (recoverRoundId && state.previous?.id === recoverRoundId && state.previous.status === 'SETTLED') {
      await this.presentResult(state.previous);
      if (this.destroyRef.destroyed || !this.account.user()) return;
    }
    if (this.presentation() && state.previous?.id !== this.presentation()!.round.id) this.cancelPresentation();
    this.table.set(state);
    this.history.set(history);
    if (this.screen === 'account') this.transactions.set(await this.games.ledger(this.transactions().page));
    if (this.screen === 'admin' && this.account.user()?.administrator) await this.loadAdmin();
  }
  async authenticate(): Promise<void> {
    await this.perform(async () => {
      if (this.screen === 'register') {
        await this.account.register(this.name, this.password);
        this.password = '';
        this.message.set('계정이 생성되었습니다. 복구 코드를 저장한 뒤 로그인하세요.');
      } else if (this.screen === 'recover') {
        await this.account.recover(this.name, this.recovery, this.replacement);
        this.recovery = '';
        this.replacement = '';
        this.message.set('암호와 복구 코드가 교체되었습니다. 새 코드로 보관 기록을 갱신하세요.');
      } else {
        await this.account.login(this.name, this.password);
        this.password = '';
        if (this.screen === 'table') await this.reload();
        else await this.router.navigateByUrl('/table');
      }
    });
  }
  async logout(): Promise<void> {
    await this.perform(async () => {
      await this.account.logout();
      await this.router.navigateByUrl('/login');
    });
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
      this.dismissResultToast();
      this.cancelPresentation();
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
      this.dismissResultToast();
      this.cancelPresentation();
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
  betTitle(value: BetType): string {
    return this.label(value);
  }
  async refill(): Promise<void> {
    await this.perform(async () => {
      this.table.set(await this.games.refill());
      await this.reload();
    });
  }
  async historyPage(direction: number): Promise<void> {
    await this.perform(async () => this.history.set(await this.games.rounds(this.history().page + direction)));
  }
  async ledgerPage(direction: number): Promise<void> {
    await this.perform(async () => this.transactions.set(await this.games.ledger(this.transactions().page + direction)));
  }
  async changePassword(): Promise<void> {
    await this.perform(async () => {
      await this.account.changePassword(this.current, this.replacement);
      this.current = '';
      this.replacement = '';
    }, '암호가 변경되었고 다른 세션은 종료되었습니다.');
  }
  async rotateRecovery(): Promise<void> {
    await this.perform(async () => {
      await this.account.rotateRecovery(this.current);
      this.current = '';
    });
  }
  async loadAdmin(): Promise<void> {
    const [summary, users, audit] = await Promise.all([
      this.account.request<AdminSummary>('GET', '/api/admin/summary'),
      this.account.request<Page<AdminUser>>('GET', `/api/admin/accounts?page=${this.users().page}&size=20`),
      this.account.request<Page<AdminAudit>>('GET', '/api/admin/audit?size=20'),
    ]);
    this.summary.set(summary);
    this.users.set(users);
    this.audits.set(audit.items);
  }
  async userPage(direction: number): Promise<void> {
    await this.perform(async () => {
      this.users.update(value => ({ ...value, page: value.page + direction }));
      await this.loadAdmin();
    });
  }
  async toggle(user: AdminUser): Promise<void> {
    await this.perform(async () => {
      await this.account.request('PATCH', `/api/admin/accounts/${encodeURIComponent(user.name)}`, {
        active: !user.active,
      });
      await this.loadAdmin();
    });
  }
  async reconcile(user: AdminUser): Promise<void> {
    await this.perform(async () => {
      const check = await this.account.request<{ balance: number; ledgerBalance: number; consistent: boolean }>(
        'GET',
        `/api/admin/accounts/${encodeURIComponent(user.name)}/check`,
      );
      this.failed.set(!check.consistent);
      this.ledgerCheck.set({ name: user.name, ...check });
      this.message.set('원장 대조 결과');
    });
  }
  refillAvailableAt(): Date | null {
    const timestamp = Date.parse(this.table()?.refillAt ?? '');
    return timestamp > 0 ? new Date(timestamp) : null;
  }

  handTotal(cards: { rank: number }[]): number {
    return cards.reduce((sum, card) => sum + (card.rank < 10 ? card.rank : 0), 0) % 10;
  }
  label(bet: string): string {
    return this.t(bet === 'MULTIPLE' ? '복수 베팅' : (this.choices.find(choice => choice.value === bet)?.label ?? bet));
  }
}
