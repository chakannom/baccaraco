// SPDX-License-Identifier: MIT
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthPageComponent } from '../auth/auth-page.component';
import { MainComponent } from '../../layouts/main/main.component';
import { PageBase } from '../../layouts/main/page-base';
import { PageFeedback } from '../../layouts/main/page-feedback';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { ChipTransaction, Page } from '../../core/model/api.model';
const emptyPage = <T>(): Page<T> => ({ items: [], total: 0, page: 0, size: 20 });
@Component({
  selector: 'app-account-page',
  standalone: true,
  imports: [AuthPageComponent, CommonModule, FormsModule, MainComponent],
  providers: [PageFeedback],
  templateUrl: './account-page.component.html',
})
export class AccountPageComponent extends PageBase implements OnInit {
  private readonly games = inject(GameRoundService);
  readonly transactions = signal<Page<ChipTransaction>>(emptyPage());
  current = '';
  replacement = '';
  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      if (await this.account.restore()) await this.reload();
    });
  }
  async reload(): Promise<void> {
    this.transactions.set(await this.games.ledger(this.transactions().page));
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
}
