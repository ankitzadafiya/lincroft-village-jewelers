import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

export const NETWORK_MESSAGE = "We can't reach the server right now. Please check your internet connection and try again.";

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && req.url.includes('/admin')) {
        auth.logout(false);
        void router.navigate(['/admin/login']);
      }
      // Plain words for visitors — never the technical "Http failure response for …" text.
      const message = error.status === 0
        ? NETWORK_MESSAGE
        : error.error?.message || 'Something went wrong on our side. Please try again.';
      // Sign-in / sign-up forms show their own message under the button; no second pop-up.
      const formShowsIt = /\/(auth\/login|customer\/login|customer\/register|customer\/google|auth\/google)/.test(req.url);
      if ((error.status >= 500 || error.status === 0) && !formShowsIt) {
        toast.error(message);
      }
      return throwError(() => error);
    })
  );
};
