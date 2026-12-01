import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { emailAddress, loginPayload } from '../../../core/utils/auth-validation';
import { SubmitLock, focusField } from '../../../core/utils/submit-lock';
import { NETWORK_MESSAGE } from '../../../core/interceptors/error.interceptor';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, AppIconComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly error = signal('');
  /** Locks the whole form while signing in (no typing, no double send). */
  readonly lock = new SubmitLock();
  readonly submitting = this.lock.busy;
  readonly slow = this.lock.slow;
  readonly showPassword = signal(false);
  readonly form = this.fb.nonNullable.group({
    email: ['', [emailAddress]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  emailError(): string {
    const errors = this.form.controls.email.errors;
    if (errors?.['required']) return 'Email is required.';
    if (errors?.['email']) return 'Enter a valid email address.';
    if (errors?.['maxlength']) return 'Email is too long.';
    return '';
  }

  passwordError(): string {
    const errors = this.form.controls.password.errors;
    if (errors?.['required']) return 'Password is required.';
    if (errors?.['minlength']) return 'Password must be at least 8 characters.';
    if (errors?.['maxlength']) return 'Password is too long.';
    return '';
  }

  submit(): void {
    if (this.submitting()) return; // Enter / double click while signing in
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    const payload = loginPayload(email, password);
    this.showPassword.set(false);
    this.lock.start(this.form);
    this.auth.login(payload).subscribe({
      next: () => this.enter(),
      error: err => this.fail(err, 'Unable to sign in.')
    });
  }

  private enter(): void {
    this.lock.stop(this.form, false); // leaving the page — keep the fields locked
    void this.router.navigateByUrl(this.auth.firstAllowedPath()).then(moved => {
      if (!moved) this.lock.stop(this.form); // stayed here for some reason: unlock
    });
  }

  private fail(err: { status?: number; error?: { message?: string } }, fallback: string): void {
    this.lock.stop(this.form);
    if (err.status === 0) {
      // couldn't reach the server: nothing was wrong with the password, so keep it
      this.error.set(NETWORK_MESSAGE);
      return;
    }
    // like other sites: keep the email, clear the password and put the cursor back in it
    this.form.controls.password.reset('');
    focusField('admin-password');
    const raw = err.error?.message || fallback;
    this.error.set(/password/i.test(String(raw)) && /demo1234/i.test(String(raw)) ? fallback : raw);
  }
}
