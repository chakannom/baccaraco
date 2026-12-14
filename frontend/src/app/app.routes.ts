// SPDX-License-Identifier: MIT
import { Routes } from '@angular/router';
import { MainComponent } from './layouts/main/main.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  ...['login', 'register', 'recover'].map(screen => ({
    path: screen,
    component: MainComponent,
    data: { screen },
  })),
  { path: '**', redirectTo: 'login' },
];
