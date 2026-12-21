// SPDX-License-Identifier: MIT
import { Directive, inject } from '@angular/core';
import { AccountService } from '../../core/auth/account.service';
import { LanguageService } from '../../core/i18n/language.service';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { PageFeedback } from './page-feedback';

@Directive()
export abstract class PageBase {
  readonly account = inject(AccountService);
  readonly i18n = inject(LanguageService);
  private readonly feedback = inject(PageFeedback);
  readonly busy = this.feedback.busy;
  readonly message = this.feedback.message;
  readonly failed = this.feedback.failed;
  readonly ledgerCheck = this.feedback.ledgerCheck;
  t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.text(key, params);
  }
  chipUnit(amount: number): string {
    return this.i18n.language() === 'en' ? (Math.abs(amount) === 1 ? 'chip' : 'chips') : '칩';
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

  private readonly refillGames = inject(GameRoundService);
  async refill(afterRefill?: () => Promise<void>): Promise<void> {
    await this.perform(async () => {
      const state = await this.refillGames.refill();
      this.account.user.update(user => (user ? { ...user, balance: state.balance } : user));
      await afterRefill?.();
    });
  }
}
