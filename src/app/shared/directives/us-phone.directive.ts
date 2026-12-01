import { Directive, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';
import { formatUsPhone, usPhoneDigits } from '../../core/utils/form-validators';

/**
 * US phone input: shows the number pad on phones, ignores letters while typing,
 * and tidies a valid number to "(732) 555-0142" when the field loses focus.
 *
 *   <input formControlName="phone" appUsPhone />
 */
@Directive({
  selector: 'input[appUsPhone]',
  host: {
    type: 'tel',
    inputmode: 'tel',
    autocomplete: 'tel',
    maxlength: '20',
    placeholder: '(732) 555-0142'
  }
})
export class UsPhoneDirective {
  private readonly ngControl = inject(NgControl, { optional: true });

  /** Block letters and symbols that can never be part of a phone number. */
  @HostListener('beforeinput', ['$event'])
  onBeforeInput(event: InputEvent): void {
    if (event.data && /[^\d\s()+.-]/.test(event.data)) event.preventDefault();
  }

  @HostListener('blur')
  onBlur(): void {
    const control = this.ngControl?.control;
    if (!control) return;
    if (usPhoneDigits(control.value)) {
      const pretty = formatUsPhone(control.value);
      if (pretty !== control.value) control.setValue(pretty);
    }
  }
}
