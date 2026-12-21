// SPDX-License-Identifier: MIT
import { Component, OnInit, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MainComponent } from '../../layouts/main/main.component';
import { PageBase } from '../../layouts/main/page-base';
import { PageFeedback } from '../../layouts/main/page-feedback';
import { LanguageSelectorComponent } from '../../shared/language-selector/language-selector.component';
import { PlayingCardComponent } from '../../shared/card/playing-card.component';
@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MainComponent, PlayingCardComponent, LanguageSelectorComponent],
  providers: [PageFeedback],
  templateUrl: './auth-page.component.html',
})
export class AuthPageComponent extends PageBase implements OnInit {
  readonly authenticated = output<void>();
  readonly embedded = input(false);
  private readonly route = inject(ActivatedRoute);
  get screen(): string {
    return this.route.snapshot.data['screen'] ?? 'login';
  }
  private readonly router = inject(Router);
  name = '';
  password = '';
  recovery = '';
  replacement = '';
  async ngOnInit(): Promise<void> {
    if (this.embedded()) return;
    await this.perform(async () => {
      if (await this.account.restore()) await this.router.navigateByUrl('/table');
    });
  }
  async authenticate(): Promise<void> {
    await this.perform(async () => {
      if (this.screen === 'register') {
        await this.account.register(this.name, this.password);
        this.password = '';
        this.message.set('계정이 생성되었습니다. 복구 코드를 저장한 뒤 로그인하세요.');
      } else if (this.screen === 'recover') {
        await this.account.recover(this.name, this.recovery, this.replacement);
        this.recovery = '';
        this.replacement = '';
        this.message.set('암호와 복구 코드가 교체되었습니다. 새 코드로 보관 기록을 갱신하세요.');
      } else {
        await this.account.login(this.name, this.password);
        this.password = '';
        this.authenticated.emit();
        await this.router.navigateByUrl('/table');
      }
    });
  }
}
