// SPDX-License-Identifier: MIT
import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { LanguageSelectorComponent } from '../../shared/language-selector/language-selector.component';
import { TableState } from '../../core/model/api.model';
import { PageBase } from './page-base';
@Component({
  selector: 'app-main',
  standalone: true,
  imports: [CommonModule, RouterLink, LanguageSelectorComponent],
  templateUrl: './main.component.html',
})
export class MainComponent extends PageBase {
  readonly table = input<TableState | null>(null);
  readonly refillRequested = output<void>();
  readonly customRefill = input(false);
  private readonly router = inject(Router);
  override async refill(): Promise<void> {
    if (this.customRefill()) this.refillRequested.emit();
    else await super.refill();
  }
  async logout(): Promise<void> {
    await this.perform(async () => {
      await this.account.logout();
      await this.router.navigateByUrl('/login');
    });
  }
}
