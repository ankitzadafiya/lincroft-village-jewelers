import { signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/**
 * Locks a form while it is being sent (sign in, create account, …), like every other site:
 * - all fields are disabled, so nothing can be typed or changed mid-request
 * - a second click / Enter is ignored (no double sends)
 * - `slow` turns on after a few seconds so the page can say "still connecting"
 *   (the API host sleeps when idle and can take a while to wake up)
 *
 *   readonly lock = new SubmitLock();
 *   if (!this.lock.start(this.form)) return;      // already sending
 *   api.call().subscribe({ next: () => this.lock.stop(this.form, false), error: () => this.lock.stop(this.form) });
 */
export class SubmitLock {
  readonly busy = signal(false);
  readonly slow = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly slowAfterMs = 6000) {}

  /** Returns false when a send is already running. Read form values *before* calling this. */
  start(form?: AbstractControl): boolean {
    if (this.busy()) return false;
    this.busy.set(true);
    this.slow.set(false);
    form?.disable({ emitEvent: false });
    this.timer = setTimeout(() => this.slow.set(true), this.slowAfterMs);
    return true;
  }

  /** `reEnable` = false when the page is about to navigate away after success. */
  stop(form?: AbstractControl, reEnable = true): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.busy.set(false);
    this.slow.set(false);
    if (reEnable) form?.enable({ emitEvent: false });
  }
}

/** Puts the cursor back in a field once it is enabled again (after a failed sign-in). */
export function focusField(id: string): void {
  setTimeout(() => (document.getElementById(id) as HTMLInputElement | null)?.focus(), 0);
}
