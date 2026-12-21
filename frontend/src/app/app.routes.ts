// SPDX-License-Identifier: MIT
import { Routes } from '@angular/router';
import { AuthPageComponent } from './pages/auth/auth-page.component';
import { AccountPageComponent } from './pages/account/account-page.component';
import { AdminPageComponent } from './pages/admin/admin-page.component';
import { TablePageComponent } from './pages/table/table-page.component';
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'table' },
  { path: 'game', pathMatch: 'full', redirectTo: 'table' },
  { path: 'operations', pathMatch: 'full', redirectTo: 'admin' },
  { path: 'table', component: TablePageComponent },
  { path: 'account', component: AccountPageComponent },
  { path: 'admin', component: AdminPageComponent },
  ...['login', 'register', 'recover'].map(screen => ({ path: screen, component: AuthPageComponent, data: { screen } })),
  { path: '**', redirectTo: 'table' },
];
