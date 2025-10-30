// src/app/guards/logged-out.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service'; // Adjust path if needed

export const loggedOutGuardFn: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    // If user is already logged in, redirect them away from login/register
    router.navigate(['/production']); // Or to a default dashboard route
    return false;
  }
  // If user is not logged in, allow access to login/register
  return true;
};
