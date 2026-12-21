// SPDX-License-Identifier: MIT
import { Injectable, signal } from '@angular/core';
@Injectable()
export class PageFeedback {
  readonly busy = signal(false);
  readonly message = signal('');
  readonly failed = signal(false);
  readonly ledgerCheck = signal<{ name: string; balance: number; ledgerBalance: number; consistent: boolean } | null>(null);
}
