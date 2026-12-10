// SPDX-License-Identifier: MIT
import { Injectable, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams, HttpXsrfTokenExtractor } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { User } from '../model/api.model';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly xsrf = inject(HttpXsrfTokenExtractor);
  private csrfBootstrap: Promise<unknown> | null = null;
  readonly user = signal<User | null>(null);
  readonly recoveryCode = signal('');

  private async csrfToken(): Promise<string> {
    if (!this.xsrf.getToken()) {
      if (!this.csrfBootstrap) {
        this.csrfBootstrap = firstValueFrom(this.http.get<boolean>('/api/authenticate', { withCredentials: true })).finally(() => {
          this.csrfBootstrap = null;
        });
      }
      await this.csrfBootstrap;
    }
    const token = this.xsrf.getToken();
    if (!token) throw new Error('The API must set an XSRF-TOKEN cookie before a mutation');
    return token;
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!path.startsWith('/api/')) throw new Error('Only application API paths are accepted');
    const url = new URL(path, this.document.baseURI);
    if (url.origin !== this.document.location.origin) throw new Error('Cookie SPA authentication requires a same-origin API proxy');
    const headers: Record<string, string> = {};
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
      headers['X-XSRF-TOKEN'] = await this.csrfToken();
    }
    try {
      return await firstValueFrom(this.http.request<T>(method, path, { body, headers, withCredentials: true }));
    } catch (failure) {
      if (failure instanceof HttpErrorResponse) {
        if (failure.status === 401) this.forget();
      }
      throw failure;
    }
  }
  async refresh(): Promise<void> {
    this.user.set(await this.request<User>('GET', '/api/me'));
  }
  async restore(): Promise<boolean> {
    try {
      await this.refresh();
      return true;
    } catch (failure) {
      if (failure instanceof HttpErrorResponse && failure.status === 401) return false;
      throw failure;
    }
  }
  async login(name: string, password: string): Promise<void> {
    const form = new HttpParams().set('username', name).set('password', password);
    await this.request<void>('POST', '/api/authentication', form);
    await this.refresh();
  }
  async register(name: string, password: string): Promise<void> {
    const result = await this.request<{ recoveryCode: string }>('POST', '/api/access/register', { name, password });
    this.recoveryCode.set(result.recoveryCode);
  }
  async recover(name: string, code: string, replacement: string): Promise<void> {
    const result = await this.request<{ recoveryCode: string }>('POST', '/api/access/recover', {
      name,
      code,
      replacement,
    });
    this.recoveryCode.set(result.recoveryCode);
    this.forget();
  }
  async changePassword(current: string, replacement: string): Promise<void> {
    const user = await this.request<User>('POST', '/api/me/password', { current, replacement });
    await this.logout();
    await this.login(user.name, replacement);
  }
  async rotateRecovery(password: string): Promise<void> {
    const result = await this.request<{ recoveryCode: string }>('POST', '/api/me/recovery', { password });
    this.recoveryCode.set(result.recoveryCode);
  }
  async logout(): Promise<void> {
    await this.request<void>('POST', '/api/logout');
    this.forget();
    this.recoveryCode.set('');
  }
  forget(): void {
    this.user.set(null);
  }
}
