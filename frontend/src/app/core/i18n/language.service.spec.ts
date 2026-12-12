// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { LanguageService, LANGUAGE_STORAGE_KEY } from './language.service';

describe('LanguageService', () => {
  beforeEach(() => localStorage.removeItem(LANGUAGE_STORAGE_KEY));
  afterEach(() => {
    TestBed.inject(LanguageService).setLanguage('ko');
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  });
  it('defaults to Korean and restores a saved English selection', () => {
    const language = TestBed.inject(LanguageService);
    expect(language.language()).toBe('ko');
    expect(language.text('Not enough chips')).toBe('보유 칩이 부족합니다.');
    language.setLanguage('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    const restored = TestBed.runInInjectionContext(() => new LanguageService());
    expect(restored.language()).toBe('en');
    expect(restored.text('암호 변경')).toBe('Change password');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Baccaraco · The Baccarat Table');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '').not.toContain('페이지 설명');
  });
  it('ignores unsupported selections and invalid saved values', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    const language = TestBed.inject(LanguageService);
    expect(language.language()).toBe('ko');
    language.setLanguage('fr');
    expect(language.language()).toBe('ko');
    expect(language.locale()).toBe('ko-KR');
  });
  it('still switches when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    const language = TestBed.inject(LanguageService);
    language.setLanguage('en');
    expect(language.text('테이블')).toBe('Table');
    expect(language.locale()).toBe('en-US');
  });
  it('translates results and parameters without changing API values or user data', () => {
    const language = TestBed.inject(LanguageService);
    expect(language.text('WIN')).toBe('승리');
    expect(language.text('칩 {value} 선택', { value: 25 })).toBe('25 칩 선택');
    language.setLanguage('en');
    expect(language.text('{bet} 베팅', { bet: 'Player' })).toBe('Bet on Player');
    expect(language.text('WIN')).toBe('Win');
    expect(language.text('Unknown account')).toBe('Unknown account');
    expect(language.text('{bet} 베팅', { bet: '<script>' })).toBe('Bet on <script>');
  });
  it('keeps error source keys so an existing error can change language', () => {
    const language = TestBed.inject(LanguageService);
    const key = language.errorKey({ error: { message: 'Not enough chips' }, status: 409 });
    expect(language.text(key)).toBe('보유 칩이 부족합니다.');
    language.setLanguage('en');
    expect(language.text(key)).toBe('Not enough chips');
    expect(language.text(language.errorKey({ status: 0 }))).toContain('Unable to connect');
    expect(language.text(language.errorKey({ status: 503, error: { message: 'Internal details' } }))).not.toContain('Internal details');
  });

  it('shows credential guidance for an empty form-login 401 response', () => {
    const language = TestBed.inject(LanguageService);
    for (const url of ['/api/authentication', 'https://example.com/api/authentication?attempt=1']) {
      const failure = new HttpErrorResponse({ status: 401, url, error: null });
      language.setLanguage('ko');
      const key = language.errorKey(failure);
      expect(language.text(key)).toBe('계정 이름 또는 암호가 올바르지 않습니다.');
      language.setLanguage('en');
      expect(language.text(key)).toBe('The account name or password is incorrect.');
    }
  });

  it('shows sign-in and permission guidance for API errors without a JSON message', () => {
    const language = TestBed.inject(LanguageService);
    const unauthenticated = language.errorKey(new HttpErrorResponse({ status: 401, url: '/api/me' }));
    const denied = language.errorKey(new HttpErrorResponse({ status: 403, url: '/api/admin/summary', error: '<html>Forbidden</html>' }));
    expect(language.text(unauthenticated)).toBe('로그인이 필요합니다.');
    expect(language.text(denied)).toBe('접근 권한이 없습니다.');
    language.setLanguage('en');
    expect(language.text(unauthenticated)).toBe('Please sign in to continue.');
    expect(language.text(denied)).toBe('You do not have permission to access this resource.');
  });

  it('preserves recognized server messages before using status-based guidance', () => {
    const language = TestBed.inject(LanguageService);
    const key = language.errorKey(
      new HttpErrorResponse({
        status: 401,
        url: '/api/me/password',
        error: { message: 'Current password is incorrect' },
      }),
    );
    expect(language.text(key)).toBe('현재 암호가 올바르지 않습니다.');
  });
});
