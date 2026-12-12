// SPDX-License-Identifier: MIT
import { Component, computed, input, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { PlayingCard } from '../../core/model/api.model';

@Component({
  selector: 'app-playing-card',
  standalone: true,
  host: { role: 'img', '[attr.aria-label]': 'label()', '[class.red-suit]': 'red()' },
  template: `<span class="index"
      >{{ rank() }}<small>{{ symbol() }}</small></span
    >
    <span class="pip" aria-hidden="true">{{ symbol() }}</span>
    <span class="signature" aria-hidden="true">B / {{ rank() }}</span>`,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
        position: relative;
        width: clamp(64px, 9vw, 100px);
        aspect-ratio: 5/7;
        flex: none;
        background: #f5f3e9;
        color: #192a3f;
        border: 1px solid #c4c6bc;
        border-radius: 9px;
        box-shadow: 0 7px 16px #0003;
        overflow: hidden;
      }
      :host.red-suit {
        color: #b23c4f;
      }
      .index {
        position: absolute;
        top: 8%;
        left: 12%;
        font: 600 clamp(0.6rem, 18cqi, 1.15rem) system-ui;
        line-height: 1;
      }
      .index small {
        display: block;
        font-size: 0.7em;
        margin-top: 4px;
      }
      .pip {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: clamp(1rem, 44cqi, 2.4rem);
      }
      .signature {
        position: absolute;
        bottom: 8%;
        right: 10%;
        font: 600 clamp(0.3rem, 8cqi, 0.5rem) system-ui;
        letter-spacing: 0.08em;
        border-top: 1px solid currentColor;
        padding-top: 4px;
      }
      @media (prefers-reduced-motion: no-preference) {
        :host {
          animation: arrive 0.25s ease-out;
        }
        @keyframes arrive {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
      }
    `,
  ],
})
export class PlayingCardComponent {
  private readonly i18n = inject(LanguageService);
  readonly card = input.required<PlayingCard>();
  readonly rank = computed(
    () => (({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }) as Record<number, string>)[this.card().rank] ?? String(this.card().rank),
  );
  readonly symbol = computed(
    () => (({ clubs: '♣', diamonds: '♦', hearts: '♥', spades: '♠' }) as Record<string, string>)[this.card().suit.toLowerCase()] ?? '?',
  );
  readonly red = computed(() => ['hearts', 'diamonds'].includes(this.card().suit.toLowerCase()));
  readonly label = computed(() => this.i18n.text('카드 {suit} {rank}', { suit: this.i18n.text(this.card().suit), rank: this.rank() }));
}
