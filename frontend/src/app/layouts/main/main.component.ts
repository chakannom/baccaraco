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
  t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.text(key, params);
  }
  private readonly router = inject(Router);
  readonly screen: string = inject(ActivatedRoute).snapshot.data['screen'];
  readonly busy = signal(false);
  readonly message = signal('');
  readonly failed = signal(false);
  name = '';
  password = '';
  recovery = '';
  replacement = '';
  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      if (!(await this.account.restore())) return;
    });
  }
  async perform(work: () => Promise<unknown>, success = ''): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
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
      }
    });
  }
  async logout(): Promise<void> {
    await this.perform(async () => {
      await this.account.logout();
      await this.router.navigateByUrl('/login');
    });
  }
}
