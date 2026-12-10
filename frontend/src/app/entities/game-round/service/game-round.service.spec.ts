// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AccountService } from '../../../core/auth/account.service';
import { GameRoundService } from './game-round.service';

describe('GameRoundService retry safety', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; Path=/; Max-Age=0';
  });
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; Path=/; Max-Age=0';
  });
  it('keeps the same reservation command after a network failure', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const account = TestBed.inject(AccountService);
    account.user.set({ name: 'alice', administrator: false, balance: 1000, joined: '' });
    const service = TestBed.inject(GameRoundService);
    const http = TestBed.inject(HttpTestingController);
    const first = service.reserve('PLAYER', 10);
    document.cookie = 'XSRF-TOKEN=csrf; Path=/';
    http.expectOne('/api/authenticate').flush(false);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const request = http.expectOne('/api/wagers');
    const command = request.request.body.command;
    request.error(new ProgressEvent('network'));
    await expect(first).rejects.toBeDefined();
    const retry = service.reserve('PLAYER', 10);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const repeated = http.expectOne('/api/wagers');
    expect(repeated.request.body.command).toBe(command);
    repeated.flush({ id: 'reserved', status: 'RESERVED' });
    expect((await retry).id).toBe('reserved');
    http.verify();
    sessionStorage.clear();
  });
  it('reuses a batch command when the same wagers are retried in a different order', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const account = TestBed.inject(AccountService);
    account.user.set({ name: 'alice', administrator: false, balance: 1000, joined: '' });
    const service = TestBed.inject(GameRoundService);
    const http = TestBed.inject(HttpTestingController);
    const banker = { bet: 'BANKER' as const, stake: 1 };
    const pair = { bet: 'PLAYER_PAIR' as const, stake: 2 };
    const first = service.reserveMany([pair, banker]);
    document.cookie = 'XSRF-TOKEN=csrf; Path=/';
    http.expectOne('/api/authenticate').flush(false);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const request = http.expectOne('/api/wagers');
    const command = request.request.body.command;
    request.error(new ProgressEvent('network'));
    await expect(first).rejects.toBeDefined();
    const retry = service.reserveMany([banker, pair]);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    const repeated = http.expectOne('/api/wagers');
    expect(repeated.request.body.command).toBe(command);
    expect(repeated.request.body.wagers).toEqual([banker, pair]);
    repeated.flush({ id: 'batch', status: 'RESERVED' });
    expect((await retry).id).toBe('batch');
    http.verify();
    sessionStorage.clear();
  });
});
