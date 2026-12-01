import { Component, computed, inject, signal } from '@angular/core';
import { SiteMediaService } from '../../core/services/site-media.service';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CustomerAuthService } from '../../core/services/customer-auth.service';
import { FavoriteService } from '../../core/services/favorite.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import {
  accountPassword,
  emailAddress,
  loginPayload,
  matchControls,
  optionalPhone,
  personName,
  registerPayload
} from '../../core/utils/auth-validation';
import { AppIconComponent } from '../../shared/icons/lvj-icons';
import { GoogleSignInComponent } from '../../shared/components/google-sign-in/google-sign-in.component';
import { UsPhoneDirective } from '../../shared/directives/us-phone.directive';
import { SubmitLock, focusField } from '../../core/utils/submit-lock';
import { NETWORK_MESSAGE } from '../../core/interceptors/error.interceptor';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, RouterLink, AppIconComponent, GoogleSignInComponent, UsPhoneDirective],
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss'
})
export class AccountComponent {
  readonly customer = inject(CustomerAuthService);
  readonly favorites = inject(FavoriteService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly mode = signal<'login' | 'register'>('login');
  readonly error = signal('');
  /** Locks the form being sent (no typing, no double send) — same as the admin sign-in. */
  readonly lock = new SubmitLock();
  readonly submitting = this.lock.busy;
  readonly slow = this.lock.slow;
  readonly showLoginPassword = signal(false);
  readonly showRegisterPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  private readonly siteMedia = inject(SiteMediaService);
  /** Store photo used on the sign-in visual panel (Admin → Site images). */
  readonly heroImage = computed(() => {
    this.siteMedia.overrides();
    return this.siteMedia.url('account.side');
  });

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [emailAddress]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly registerForm = this.fb.nonNullable.group(
    {
      name: ['', [personName]],
      email: ['', [emailAddress]],
      phone: ['', [optionalPhone]],
      password: ['', [accountPassword]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: matchControls('password', 'confirmPassword') }
  );

  constructor() {
    inject(SeoService).set({
      title: 'Account',
      description: 'Sign in to Lincroft Village Jewelers to save your wishlist to your account.',
      path: '/account',
      noIndex: true
    });

    const wishlist = this.route.snapshot.queryParamMap.get('wishlist');
    if (wishlist) {
      this.favorites.setPending(wishlist);
    }
  }

  setMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.error.set('');
    this.loginForm.markAsUntouched();
    this.registerForm.markAsUntouched();
  }

  invalid(control: AbstractControl | null): boolean {
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  confirmInvalid(): boolean {
    const confirm = this.registerForm.controls.confirmPassword;
    return (
      this.invalid(confirm) ||
      (this.registerForm.hasError('mismatch') && (confirm.touched || confirm.dirty))
    );
  }

  message(control: AbstractControl | null, label: string): string {
    if (!control?.errors) return '';
    if (control.errors['required']) return `${label} is required.`;
    if (control.errors['email']) return 'Enter a valid email address.';
    if (control.errors['minlength']) {
      const need = control.errors['minlength'].requiredLength as number;
      return `${label} must be at least ${need} characters.`;
    }
    if (control.errors['maxlength']) return `${label} is too long.`;
    if (control.errors['name']) return 'Use letters, spaces, hyphen, or apostrophe only.';
    if (control.errors['phone']) return 'Enter a valid 10-digit US phone number, e.g. (732) 555-0142.';
    if (control.errors['passwordLetter']) return 'Include at least one letter.';
    if (control.errors['passwordNumber']) return 'Include at least one number.';
    return `${label} is invalid.`;
  }

  initials(): string {
    const name = this.customer.user()?.name?.trim() || this.customer.user()?.email || 'A';
    const parts = name.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? 'A') + (parts[1]?.[0] ?? '')).toUpperCase();
  }

  google(idToken: string): void {
    if (this.submitting()) return;
    this.error.set('');
    this.lock.start(this.loginForm);
    this.customer.loginWithGoogle(idToken).subscribe({
      next: session => {
        this.lock.stop(this.loginForm);
        this.toast.success('Welcome. Your wishlist is ready.', 'Signed in');
        this.afterAuth(session.user.role);
      },
      error: err => {
        this.lock.stop(this.loginForm);
        this.error.set(this.safeError(err, 'Unable to sign in with Google.'));
      }
    });
  }

  login(): void {
    if (this.submitting()) return; // Enter / double click while signing in
    this.error.set('');
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const { email, password } = this.loginForm.getRawValue();
    const payload = loginPayload(email, password);
    this.showLoginPassword.set(false);
    this.lock.start(this.loginForm);
    this.customer.login(payload).subscribe({
      next: session => {
        this.lock.stop(this.loginForm);
        this.loginForm.reset();
        this.toast.success('Welcome back. Your wishlist is synced.', 'Signed in');
        this.afterAuth(session.user.role);
      },
      error: err => {
        this.lock.stop(this.loginForm);
        if (err.status !== 0) {
          // like other sites: keep the email, clear the password and put the cursor back in it
          this.loginForm.controls.password.reset('');
          focusField('login-password');
        }
        this.error.set(this.safeError(err, 'Unable to sign in. Check your email and password.'));
      }
    });
  }

  register(): void {
    if (this.submitting()) return;
    this.error.set('');
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    const value = this.registerForm.getRawValue();
    const payload = registerPayload(value);
    this.showRegisterPassword.set(false);
    this.showConfirmPassword.set(false);
    this.lock.start(this.registerForm);
    this.customer.register(payload).subscribe({
      next: session => {
        this.lock.stop(this.registerForm);
        this.registerForm.reset();
        this.toast.success('Account created. Your wishlist will save to this account.', 'Welcome');
        this.afterAuth(session.user.role);
      },
      error: err => {
        this.lock.stop(this.registerForm);
        this.error.set(this.safeError(err, 'Unable to create the account. Try a different email.'));
      }
    });
  }

  logout(): void {
    this.customer.logout();
    this.toast.info('You are signed out.');
  }

  private afterAuth(role: string): void {
    if (role === 'admin' || role === 'staff') {
      void this.router.navigate(['/account']);
      return;
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl?.startsWith('/') && !returnUrl.startsWith('//')) {
      void this.router.navigateByUrl(returnUrl);
      return;
    }
    void this.router.navigate(['/favorites']);
  }

  private safeError(err: { status?: number; error?: { message?: string }; message?: string }, fallback: string): string {
    if (err?.status === 0) return NETWORK_MESSAGE;
    // only the server's own message — never Angular's technical "Http failure response …" text
    const raw = err?.error?.message || fallback;
    if (/password/i.test(raw) && /guest@|welcome123|demo1234/i.test(raw)) return fallback;
    return raw;
  }
}
