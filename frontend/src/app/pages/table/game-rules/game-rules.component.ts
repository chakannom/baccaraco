// SPDX-License-Identifier: MIT
import { Component, inject } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';

@Component({
  selector: 'app-game-rules',
  standalone: true,
  imports: [],
  templateUrl: './game-rules.component.html',
  styleUrl: './game-rules.component.scss',
})
export class GameRulesComponent {
  readonly i18n = inject(LanguageService);
  t(key: string): string {
    return this.i18n.text(key);
  }
}
