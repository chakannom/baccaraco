// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../core/i18n/language.service';
import { PlayingCardComponent } from './playing-card.component';

describe('PlayingCardComponent', () => {
  beforeEach(() => TestBed.inject(LanguageService).setLanguage('en'));
  afterEach(() => TestBed.inject(LanguageService).setLanguage('ko'));
  it('renders an accessible red ace without fetching artwork', () => {
    const fixture = TestBed.createComponent(PlayingCardComponent);
    fixture.componentRef.setInput('card', { rank: 1, suit: 'hearts' });
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.getAttribute('aria-label')).toBe('A of hearts');
    expect(element.classList.contains('red-suit')).toBe(true);
    expect(element.querySelector('.pip')?.textContent).toBe('♥');
    expect(element.querySelector('img')).toBeNull();
    TestBed.inject(LanguageService).setLanguage('ko');
    fixture.detectChanges();
    expect(element.getAttribute('aria-label')).toBe('카드 하트 A');
  });
  it('distinguishes a black face card from a red suit', () => {
    const fixture = TestBed.createComponent(PlayingCardComponent);
    fixture.componentRef.setInput('card', { rank: 13, suit: 'spades' });
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.getAttribute('aria-label')).toBe('K of spades');
    expect(element.classList.contains('red-suit')).toBe(false);
  });
});
