// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { ProductionComponent } from './components/production/production.component';
import { RegisterComponent } from './components/register/register.component';
import { HistoryComponent } from './components/history/history.component';
import { ProfileComponent } from './components/profile/profile.component';
import { authGuardFn } from './guards/auth.guard';
import { loggedOutGuardFn } from './guards/logged-out.guard'; // IMPORT THE NEW GUARD
import { CanDeactivateProductionGuard } from './guards/can-deactivate-production.guard'; // IMPORT THE GUARD
export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [loggedOutGuardFn] }, // APPLY GUARD
  { path: 'register', component: RegisterComponent, canActivate: [loggedOutGuardFn] }, // APPLY GUARD
  {
    path: 'production',
    component: ProductionComponent,
    canActivate: [authGuardFn],
    canDeactivate: [CanDeactivateProductionGuard]
  },
  {
    path: 'history',
    component: HistoryComponent,
    canActivate: [authGuardFn]
  },
  {
    path: 'profile',
    component: ProfileComponent,
    canActivate: [authGuardFn]
  },
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: '**', redirectTo: '/login' } // Or a 404 page
];