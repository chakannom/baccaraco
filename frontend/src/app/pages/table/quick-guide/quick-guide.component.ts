// SPDX-License-Identifier: MIT
import { Component, inject } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { CommonModule } from '@angular/common';
import { TableWageringService } from '../table-wagering.service';
import { GameRulesComponent } from '../game-rules/game-rules.component';

@Component({
  selector: 'app-quick-guide',
  standalone: true,
  imports: [CommonModule, GameRulesComponent],
  templateUrl: './quick-guide.component.html',
  styleUrl: './quick-guide.component.scss',
})
export class QuickGuideComponent {
  readonly i18n = inject(LanguageService);
  readonly wagering = inject(TableWageringService);
  t(key: string): string {
    return this.i18n.text(key);
  }
}
