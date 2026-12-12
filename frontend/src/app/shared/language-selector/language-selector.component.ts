// SPDX-License-Identifier: MIT
import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  template: `<label>
    <span aria-hidden="true">文 / A</span>
    <select [attr.aria-label]="i18n.text('언어 선택')" [value]="i18n.language()" (change)="i18n.setLanguage($any($event.target).value)">
      <option value="ko" lang="ko">한국어</option>
      <option value="en" lang="en">English</option>
    </select>
  </label>`,
  styles: [
    `
      :host {
        display: inline-block;
      }
      label {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        color: inherit;
        font: 500 0.85rem system-ui;
      }
      select {
        min-height: 38px;
        border: 1px solid #a79363;
        border-radius: 7px;
        background: #f1ebde;
        color: #253327;
        padding: 0.4rem 0.6rem;
        cursor: pointer;
      }
      @media (max-width: 650px) {
        label > span {
          display: none;
        }
      }
      select:focus-visible {
        outline: 3px solid #a79363;
        outline-offset: 3px;
      }
    `,
  ],
})
export class LanguageSelectorComponent {
  readonly i18n = inject(LanguageService);
}
