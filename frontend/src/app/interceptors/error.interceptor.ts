// src/app/interceptors/error.interceptor.ts
import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service'; // Adjust path as needed
import { Router } from '@angular/router'; // To redirect

export const errorInterceptorFn: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 || error.status === 403) {
        // Check if the error is from our API and not some other 401/403
        if (req.url.startsWith('http://localhost:3000/api')) {
          console.error('Auth Error Interceptor: Detected 401/403, logging out.', error);
          authService.logout(); // This will clear token and navigate to /login
          // Optionally, you could add a query param to login to show a message
          // router.navigate(['/login'], { queryParams: { sessionExpired: true } });
        }
      }
      // Rethrow the error so it can be handled by component-level error handlers if needed
      return throwError(() => error);
    })
  );
};