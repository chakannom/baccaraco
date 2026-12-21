// SPDX-License-Identifier: MIT
import { Directive, inject } from '@angular/core';
import { PageBase } from '../../layouts/main/page-base';
import { BetType, GameRound } from '../../core/model/api.model';
import { CardPresentationService } from './card-presentation.service';
import { TableWageringService } from './table-wagering.service';

@Directive()
export abstract class TableView extends PageBase {
  readonly wagering = inject(TableWageringService);
  readonly cards = inject(CardPresentationService);
  winnerTitle(winner: string | null): string {
    return this.t(winner === 'PLAYER' ? '플레이어 승리!' : winner === 'BANKER' ? '뱅커 승리!' : '무승부!');
  }
  roundResultTitle(round: GameRound): string {
    if (round.status === 'SETTLED' && round.bet === 'MULTIPLE' && round.returned === round.stake) {
      return this.t('손익 없음');
    }
    return this.t(round.status === 'RESERVED' ? 'PENDING' : (round.result ?? 'CANCELLED'));
  }

  betTitle(value: BetType): string {
    return this.label(value);
  }
  label(bet: string): string {
    return this.t(bet === 'MULTIPLE' ? '복수 베팅' : (this.wagering.choices.find(choice => choice.value === bet)?.label ?? bet));
  }
}
