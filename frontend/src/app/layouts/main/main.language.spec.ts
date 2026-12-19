// SPDX-License-Identifier: MIT
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AccountService } from '../../core/auth/account.service';
import { LanguageService } from '../../core/i18n/language.service';
import { User } from '../../core/model/api.model';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { MainComponent } from './main.component';

describe('Language across application screens', () => {
  afterEach(() => TestBed.inject(LanguageService).setLanguage('ko'));
  it('loads an empty table after signing in from the table URL without a manual refresh', async () => {
    const user = signal<User | null>(null);
    const games = {
      state: vi.fn().mockResolvedValue({ balance: 1000, pending: null, previous: null, refillAt: '1970-01-01T00:00:00Z' }),
      rounds: vi.fn().mockResolvedValue({ items: [], total: 0, page: 0, size: 20 }),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: AccountService,
          useValue: {
            user,
            recoveryCode: signal(''),
            restore: async () => false,
            login: async () => {
              user.set({ name: 'new-player', administrator: false, balance: 1000, joined: '' });
            },
          },
        },
        { provide: GameRoundService, useValue: games },
      ],
    });
    const harness = await RouterTestingHarness.create();
    const table = await harness.navigateByUrl('/table', MainComponent);
    await harness.fixture.whenStable();
    await table.authenticate();
    harness.detectChanges();
    expect(games.state).toHaveBeenCalledOnce();
    expect(games.rounds).toHaveBeenCalledOnce();
    expect(harness.routeNativeElement!.querySelector<HTMLButtonElement>('.add-chip')!.disabled).toBe(false);
    table.addChip();
    expect(table.stake).toBe(1);
    expect(table.canReserve()).toBe(true);
  });
  it('keeps the selected language across authentication, account and admin routes', async () => {
    const user = signal<User | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AccountService, useValue: { user, recoveryCode: signal(''), restore: async () => false } },
        { provide: GameRoundService, useValue: {} },
      ],
    });
    TestBed.inject(LanguageService).setLanguage('ko');
    const harness = await RouterTestingHarness.create();
    const registration = await harness.navigateByUrl('/register', MainComponent);
    await harness.fixture.whenStable();
    const nameInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('input[name="name"]')!;
    const passwordInput = harness.routeNativeElement!.querySelector<HTMLInputElement>('input[name="password"]')!;
    nameInput.value = 'alice';
    nameInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'a-passphrase';
    passwordInput.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    harness.detectChanges();
    const selector: HTMLSelectElement = harness.routeNativeElement!.querySelector('select')!;
    selector.value = 'en';
    selector.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Create account');
    expect(harness.routeNativeElement!.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('alice');
    expect(registration.password).toBe('a-passphrase');
    await harness.navigateByUrl('/recover', MainComponent);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Reset password');
    expect(harness.routeNativeElement!.querySelector('select')!.value).toBe('en');
    user.set({ name: 'alice', administrator: true, balance: 1000, joined: '' });
    await harness.navigateByUrl('/account', MainComponent);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Security settings');
    expect(harness.routeNativeElement!.textContent).toContain('No records yet.');
    await harness.navigateByUrl('/admin', MainComponent);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Operations overview');
    expect(harness.routeNativeElement!.textContent).toContain('No records yet.');
    TestBed.inject(LanguageService).setLanguage('ko');
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('운영 현황');
  });
});
