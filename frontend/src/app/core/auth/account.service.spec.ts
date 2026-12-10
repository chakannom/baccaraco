// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AccountService } from './account.service';

const alice = { name: 'alice', administrator: false, balance: 1000, joined: '' };
const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
const setCsrf = (token: string) => {
  document.cookie = `XSRF-TOKEN=${token}; Path=/`;
};
const clearCsrf = () => {
  document.cookie = 'XSRF-TOKEN=; Path=/; Max-Age=0';
};

describe('AccountService form login and SPA cookie boundary', () => {
  let service: AccountService;
  let http: HttpTestingController;
  beforeEach(() => {
    clearCsrf();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AccountService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    clearCsrf();
  });

  async function bootstrap(token = 'cookie-csrf'): Promise<void> {
    const request = http.expectOne('/api/authenticate');
    expect(request.request.withCredentials).toBe(true);
    setCsrf(token);
    request.flush(false);
    await tick();
  }

  async function login(): Promise<void> {
    const pending = service.login('alice', 'passphrase');
    await bootstrap();
    const request = http.expectOne('/api/authentication');
    expect(request.request.body.get('username')).toBe('alice');
    expect(request.request.body.get('password')).toBe('passphrase');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('cookie-csrf');
    expect(request.request.headers.has('Authorization')).toBe(false);
    clearCsrf();
    request.flush(null);
    await tick();
    const identity = http.expectOne('/api/me');
    setCsrf('after-login');
    identity.flush(alice);
    await pending;
  }

  it('uses standard form login and the fresh cookie for the next mutation', async () => {
    await login();
    expect(service.user()).toEqual(alice);
    const pending = service.request('POST', '/api/wagers', { stake: 10 });
    await tick();
    const wager = http.expectOne('/api/wagers');
    expect(wager.request.headers.get('X-XSRF-TOKEN')).toBe('after-login');
    expect(wager.request.withCredentials).toBe(true);
    wager.flush({});
    await pending;
  });

  it('restores identity from the server on a fresh page', async () => {
    const pending = service.restore();
    const identity = http.expectOne('/api/me');
    expect(identity.request.withCredentials).toBe(true);
    expect(identity.request.headers.has('Authorization')).toBe(false);
    identity.flush(alice);
    expect(await pending).toBe(true);
    expect(service.user()).toEqual(alice);
  });

  it('treats an anonymous page load as signed out but reports server failures', async () => {
    const pending = service.restore();
    http.expectOne('/api/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await pending).toBe(false);
    const failed = service.restore();
    http.expectOne('/api/me').flush({}, { status: 500, statusText: 'Server error' });
    await expect(failed).rejects.toBeDefined();
  });

  it('refuses external URLs before attaching credentials', async () => {
    await expect(service.request('GET', 'https://external.invalid/api/me')).rejects.toBeDefined();
    http.expectNone('https://external.invalid/api/me');
  });

  it('shares cookie bootstrap between concurrent mutations and retries failed bootstrap', async () => {
    const first = service.request('POST', '/api/refill', {});
    http.expectOne('/api/authenticate').flush({}, { status: 503, statusText: 'Unavailable' });
    await expect(first).rejects.toBeDefined();
    const second = service.request('POST', '/api/refill', {});
    const third = service.request('PATCH', '/api/admin/accounts/alice', { active: false });
    await bootstrap();
    for (const path of ['/api/refill', '/api/admin/accounts/alice']) {
      const request = http.expectOne(path);
      expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('cookie-csrf');
      request.flush({});
    }
    await Promise.all([second, third]);
  });

  it('clears identity when the session is rejected', async () => {
    await login();
    const pending = service.request('GET', '/api/table');
    http.expectOne('/api/table').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expect(pending).rejects.toBeDefined();
    expect(service.user()).toBeNull();
  });

  it('never replays a rejected mutation and reads the latest cookie on retry', async () => {
    const pending = service.register('alice', 'passphrase');
    await bootstrap();
    http.expectOne('/api/access/register').flush({}, { status: 403, statusText: 'Forbidden' });
    await expect(pending).rejects.toBeDefined();
    http.expectNone('/api/access/register');
    setCsrf('rotated');
    const retry = service.register('alice', 'passphrase');
    await tick();
    const request = http.expectOne('/api/access/register');
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('rotated');
    request.flush({ recoveryCode: 'recovery' });
    await retry;
  });

  it('renews through form login after changing the password', async () => {
    await login();
    const changed = service.changePassword('passphrase', 'replacement');
    await tick();
    http.expectOne('/api/me/password').flush(alice);
    await tick();
    const logout = http.expectOne('/api/logout');
    clearCsrf();
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await tick();
    await bootstrap('after-logout');
    const authentication = http.expectOne('/api/authentication');
    expect(authentication.request.body.get('password')).toBe('replacement');
    clearCsrf();
    authentication.flush(null);
    await tick();
    setCsrf('after-renewal');
    http.expectOne('/api/me').flush(alice);
    await changed;
    expect(service.user()).toEqual(alice);
  });

  it('clears identity on logout and bootstraps the next CSRF cookie', async () => {
    await login();
    const pending = service.logout();
    await tick();
    const logout = http.expectOne('/api/logout');
    expect(logout.request.headers.get('X-XSRF-TOKEN')).toBe('after-login');
    clearCsrf();
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await pending;
    expect(service.user()).toBeNull();
    const registration = service.register('alice', 'passphrase');
    await bootstrap('after-logout');
    http.expectOne('/api/access/register').flush({ recoveryCode: 'new-code' });
    await registration;
  });

  it('keeps the visible session when logout fails before the server confirms it', async () => {
    await login();
    const pending = service.logout();
    await tick();
    http.expectOne('/api/logout').flush({}, { status: 503, statusText: 'Unavailable' });
    await expect(pending).rejects.toBeDefined();
    expect(service.user()).toEqual(alice);
  });
});
