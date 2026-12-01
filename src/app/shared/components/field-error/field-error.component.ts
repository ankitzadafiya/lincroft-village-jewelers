import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroupDirective } from '@angular/forms';
import { merge } from 'rxjs';

/**
 * One consistent error line under a form field.
 * Shows only after the visitor touched the field (or tried to submit).
 *
 *   <app-field-error [control]="form.controls.phone" label="Phone" />
 */
@Component({
  selector: 'app-field-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (show()) {
      <span class="field-error" role="alert">{{ message() }}</span>
    }
  `
})
export class FieldErrorComponent implements OnInit {
  readonly control = input.required<AbstractControl | null>();
  readonly label = input('This field');

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formDir = inject(FormGroupDirective, { optional: true });

  ngOnInit(): void {
    // OnPush: refresh when the value/status changes or the form is submitted.
    const c = this.control();
    const streams = [c?.statusChanges, c?.valueChanges, c?.events, this.formDir?.ngSubmit].filter(Boolean) as never[];
    merge(...streams).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
  }

  /** Touched/dirty only — every form marks all fields touched on a failed submit,
   *  and form.reset() clears that, so a freshly cleared form shows no errors. */
  show(): boolean {
    const c = this.control();
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  message(): string {
    const e = this.control()?.errors;
    const label = this.label();
    if (!e) return '';
    if (e['required']) return `${label} is required.`;
    if (e['usPhone']) return 'Enter a valid 10-digit US phone number, e.g. (732) 555-0142.';
    if (e['phone']) return 'Enter a valid 10-digit US phone number, e.g. (732) 555-0142.';
    if (e['whatsApp']) return 'Enter a US number, or include the country code for other countries.';
    if (e['email']) return 'Enter a valid email address, e.g. name@example.com.';
    if (e['url']) return 'Enter a full link starting with https://';
    if (e['zip']) return 'Enter a 5-digit ZIP code (or ZIP+4, e.g. 07738-1234).';
    if (e['usState']) return 'Use the 2-letter state code, e.g. NJ.';
    if (e['sku']) return 'Use letters, numbers, dots, dashes or underscores only — no spaces (e.g. LVJ-RNG-001).';
    if (e['slug']) return 'Use lowercase letters, numbers and hyphens only, e.g. lab-grown-rings.';
    if (e['name']) return 'Use letters, spaces, hyphens or apostrophes only.';
    if (e['minlength']) return `${label} must be at least ${e['minlength'].requiredLength} characters.`;
    if (e['maxlength']) return `${label} can be at most ${e['maxlength'].requiredLength} characters.`;
    if (e['wholeNumber']) return `${label} must be a whole number.`;
    if (e['number']) return `${label} must be a number.`;
    if (e['min']) return `${label} must be ${e['min'].min} or more.`;
    if (e['max']) return `${label} must be ${e['max'].max} or less.`;
    if (e['passwordLetter']) return 'Include at least one letter.';
    if (e['passwordNumber']) return 'Include at least one number.';
    if (e['compareAt']) return 'Compare-at price must be higher than the price.';
    return `${label} is not valid.`;
  }
}
