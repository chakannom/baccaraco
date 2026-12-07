// SPDX-License-Identifier: MIT
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { ApplicationComponent } from './app/app.component';
import { routes } from './app/app.routes';

bootstrapApplication(ApplicationComponent, {
  providers: [provideHttpClient(), provideRouter(routes)],
}).catch(() => {
  document.body.textContent = '앱을 시작하지 못했습니다. 새로고침해주세요. / Unable to start. Please reload.';
});
