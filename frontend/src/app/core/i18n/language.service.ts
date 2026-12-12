// SPDX-License-Identifier: MIT
import { Injectable, computed, inject, signal } from '@angular/core';
import { DOCUMENT, registerLocaleData } from '@angular/common';
import koreanLocale from '@angular/common/locales/ko';
import { ENGLISH, KOREAN } from './messages';

registerLocaleData(koreanLocale);
export type Language = 'ko' | 'en';
export const LANGUAGE_STORAGE_KEY = 'baccaraco.language';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly selected = signal<Language>(this.load());
  readonly language = this.selected.asReadonly();
  readonly locale = computed(() => (this.language() === 'ko' ? 'ko-KR' : 'en-US'));

  constructor() {
    this.updateDocument();
  }
  private load(): Language {
    try {
      return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'ko';
    } catch {
      return 'ko';
    }
  }
  setLanguage(value: string): void {
    if (value !== 'ko' && value !== 'en') return;
    this.selected.set(value);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, value);
    } catch {
      // Selection still works when browser storage is unavailable.
    }
    this.updateDocument();
  }
  text(key: string, params: Record<string, string | number> = {}): string {
    const catalog = this.language() === 'ko' ? KOREAN : ENGLISH;
    const value = Object.hasOwn(catalog, key) ? catalog[key] : key;
    return value.replace(/\{(\w+)\}/g, (placeholder, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : placeholder));
  }
  errorKey(failure: { status?: number; url?: string | null; error?: { message?: string }; message?: string } | null): string {
    const key = failure?.error?.message;
    if (key && Object.hasOwn(KOREAN, key)) return key;
    if (failure?.status === 0) return '연결할 수 없습니다. 네트워크를 확인하고 다시 시도해주세요.';
    if (failure?.status === 401) {
      const path = failure.url?.split(/[?#]/, 1)[0];
      return path?.endsWith('/api/authentication') ? 'Invalid account or password' : 'Unauthorized';
    }
    if (failure?.status === 403) return 'Forbidden';
    if (failure?.status === 429) return 'Too many requests';
    return '요청을 완료하지 못했습니다. 상태를 새로고침하고 다시 시도해주세요.';
  }
  private updateDocument(): void {
    this.document.documentElement.lang = this.language();
    this.document.title = 'Baccaraco · ' + this.text('The Baccarat Table');
    this.document.querySelector('meta[name="description"]')?.setAttribute('content', this.text('페이지 설명'));
  }
}
