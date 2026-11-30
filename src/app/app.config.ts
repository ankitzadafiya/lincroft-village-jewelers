import { ApplicationConfig, provideAppInitializer, inject, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { catchError, firstValueFrom, forkJoin, of, race, shareReplay, timer } from 'rxjs';
import { routes } from './app.routes';
import { apiHeadersInterceptor } from './core/interceptors/api-headers.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { loadingInterceptor } from './core/interceptors/loading.interceptor';
import { mockApiInterceptor } from './core/interceptors/mock-api.interceptor';
import { AuthService } from './core/services/auth.service';
import { ConfigurationService } from './core/services/configuration.service';
import { CustomerAuthService } from './core/services/customer-auth.service';
import { SiteMediaService } from './core/services/site-media.service';
import { ThemeService } from './core/services/theme.service';
import { LincroftPreset } from './core/theme/lincroft.preset';

/** Longest the app waits for the API before showing the page. */
const STARTUP_WAIT_MS = 3000;

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })
    ),
    provideHttpClient(withInterceptors([
      loadingInterceptor,
      apiHeadersInterceptor,
      authInterceptor,
      mockApiInterceptor,
      errorInterceptor
    ])),
    provideAnimationsAsync(),
    providePrimeNG({
      ripple: true,
      theme: {
        preset: LincroftPreset,
        options: { darkModeSelector: '[data-theme="dark"]' }
      }
    }),
    MessageService,
    ConfirmationService,
    provideAppInitializer(() => {
      inject(ThemeService);
      const config = inject(ConfigurationService);
      const auth = inject(AuthService);
      const customer = inject(CustomerAuthService);
      const siteMedia = inject(SiteMediaService);
      // Never block the first paint on the API (Render can be slow to wake up or down):
      // start everything, wait at most STARTUP_WAIT_MS, then render. Late responses
      // still land in their signals and the page updates itself.
      const startup$ = forkJoin({
        config: config.load().pipe(catchError(() => of(null))),
        auth: auth.restore(),
        customer: customer.restore(),
        // custom storefront photos/videos (falls back to defaults on error)
        siteMedia: siteMedia.load()
      }).pipe(shareReplay(1));
      startup$.subscribe();
      return firstValueFrom(race(startup$, timer(STARTUP_WAIT_MS)), { defaultValue: null });
    })
  ]
};
