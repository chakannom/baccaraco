// SPDX-License-Identifier: MIT
import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthPageComponent } from '../auth/auth-page.component';
import { MainComponent } from '../../layouts/main/main.component';
import { PageBase } from '../../layouts/main/page-base';
import { PageFeedback } from '../../layouts/main/page-feedback';
import { AdminAudit, AdminSummary, AdminUser, Page } from '../../core/model/api.model';
const emptyPage = <T>(): Page<T> => ({ items: [], total: 0, page: 0, size: 20 });
@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [AuthPageComponent, CommonModule, RouterLink, MainComponent],
  providers: [PageFeedback],
  templateUrl: './admin-page.component.html',
})
export class AdminPageComponent extends PageBase implements OnInit {
  readonly users = signal<Page<AdminUser>>(emptyPage());
  readonly audits = signal<AdminAudit[]>([]);
  readonly summary = signal<AdminSummary | null>(null);
  async ngOnInit(): Promise<void> {
    await this.perform(async () => {
      if (await this.account.restore()) await this.reload();
    });
  }
  async reload(): Promise<void> {
    if (this.account.user()?.administrator) await this.loadAdmin();
  }
  async loadAdmin(): Promise<void> {
    const [summary, users, audit] = await Promise.all([
      this.account.request<AdminSummary>('GET', '/api/admin/summary'),
      this.account.request<Page<AdminUser>>('GET', `/api/admin/accounts?page=${this.users().page}&size=20`),
      this.account.request<Page<AdminAudit>>('GET', '/api/admin/audit?size=20'),
    ]);
    this.summary.set(summary);
    this.users.set(users);
    this.audits.set(audit.items);
  }
  async userPage(direction: number): Promise<void> {
    await this.perform(async () => {
      this.users.update(value => ({ ...value, page: value.page + direction }));
      await this.loadAdmin();
    });
  }
  async toggle(user: AdminUser): Promise<void> {
    await this.perform(async () => {
      await this.account.request('PATCH', `/api/admin/accounts/${encodeURIComponent(user.name)}`, {
        active: !user.active,
      });
      await this.loadAdmin();
    });
  }
  async reconcile(user: AdminUser): Promise<void> {
    await this.perform(async () => {
      const check = await this.account.request<{ balance: number; ledgerBalance: number; consistent: boolean }>(
        'GET',
        `/api/admin/accounts/${encodeURIComponent(user.name)}/check`,
      );
      this.failed.set(!check.consistent);
      this.ledgerCheck.set({ name: user.name, ...check });
      this.message.set('원장 대조 결과');
    });
  }
}
