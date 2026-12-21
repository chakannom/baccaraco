// SPDX-License-Identifier: MIT
import { Injectable, DestroyRef, inject, signal, effect } from '@angular/core';
import { AccountService } from '../../core/auth/account.service';
import { GameRound } from '../../core/model/api.model';
import { TableStateStore } from './table-state';
type Hand = 'player' | 'banker';
interface CardPresentation {
  round: GameRound;
  sequence: number;
  landed: Record<Hand, boolean[]>;
}

@Injectable()
export class CardPresentationService {
  private readonly account = inject(AccountService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = inject(TableStateStore);
  private readonly table = this.state.table;
  private readonly dealing = this.state.dealing;
  readonly resultToast = signal<GameRound | null>(null);
  readonly presentation = signal<CardPresentation | null>(null);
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

  announceResult(round: GameRound): void {
    if (round.status !== 'SETTLED' || !['PLAYER', 'BANKER', 'TIE'].includes(round.winner ?? '') || this.announcedRound === round.id) return;
    this.dismissResultToast();
    this.announcedRound = round.id;
    this.resultToast.set(round);
    this.toastTimer = setTimeout(() => this.dismissResultToast(), 5000);
  }

  cancelPresentation(): void {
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

  async present(round: GameRound, beforePresent: () => void): Promise<boolean> {
    if (round.status !== 'SETTLED' || this.announcedRound === round.id || this.destroyRef.destroyed) return false;
    beforePresent();
    this.cancelPresentation();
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
    return finished && !this.destroyRef.destroyed && !!this.account.user();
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

  handTotal(cards: { rank: number }[]): number {
    return cards.reduce((sum, card) => sum + (card.rank < 10 ? card.rank : 0), 0) % 10;
  }
}
