// src/app/app.config.ts
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authTokenInterceptorFn } from './interceptors/auth-token.interceptor'; // Ensure correct name and path
import { errorInterceptorFn } from './interceptors/error.interceptor'; // IMPORT NEW INTERCEPTOR

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([authTokenInterceptorFn,errorInterceptorFn
        
  ]
      ) // Use the exported const name from your interceptor file
    )
  ]
};