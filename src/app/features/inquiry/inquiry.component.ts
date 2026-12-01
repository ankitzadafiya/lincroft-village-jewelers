import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { emailAddress, personName } from '../../core/utils/auth-validation';
import { formatUsPhone, optionalText, usPhone } from '../../core/utils/form-validators';
import { FieldErrorComponent } from '../../shared/components/field-error/field-error.component';
import { UsPhoneDirective } from '../../shared/directives/us-phone.directive';

const DEFAULT_MESSAGE = 'I would like more information about the pieces in my inquiry bag.';
import { RouterLink } from '@angular/router';
import { InquiryService } from '../../core/services/inquiry.service';
import { InquiryItem } from '../../core/models';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ContactActionsComponent } from '../../shared/components/contact-actions/contact-actions.component';
import { AppIconComponent } from '../../shared/icons/lvj-icons';

@Component({
  selector: 'app-inquiry',
  imports: [ReactiveFormsModule, RouterLink, EmptyStateComponent, InputTextModule, TextareaModule, ContactActionsComponent, AppIconComponent, FieldErrorComponent, UsPhoneDirective],
  templateUrl: './inquiry.component.html',
  styleUrl: './inquiry.component.scss'
})
export class InquiryComponent {
  readonly inquiry = inject(InquiryService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly seo = inject(SeoService);

  readonly sending = signal(false);
  readonly form = this.fb.nonNullable.group({
    name: ['', [personName]],
    email: ['', [emailAddress]],
    phone: ['', [usPhone]],
    message: [DEFAULT_MESSAGE, [optionalText(2000)]]
  });

  constructor() {
    this.seo.set({
      title: 'Inquiry bag',
      description: 'Request information on selected jewelry from Lincroft Village Jewelers.',
      path: '/inquiry',
      noIndex: true
    });
  }

  submit(): void {
    if (!this.inquiry.count()) {
      this.toast.error('Your inquiry bag is empty.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please check the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    this.sending.set(true);
    this.inquiry.submit({
      name: v.name.trim(),
      email: v.email.trim().toLowerCase(),
      phone: formatUsPhone(v.phone),
      message: v.message.trim()
    }).subscribe({
      next: res => {
        this.sending.set(false);
        this.toast.success(res.message || 'We will reply within one business day.', 'Inquiry sent');
        this.inquiry.clear();
        this.form.reset({ name: '', email: '', phone: '', message: DEFAULT_MESSAGE });
      },
      error: err => {
        this.sending.set(false);
        this.toast.error(err.error?.message || 'Unable to send inquiry. Please try again.');
      }
    });
  }

  lineKey(item: InquiryItem): string {
    return InquiryService.lineKey(item);
  }

  optionSummary(item: InquiryItem): string {
    return InquiryService.optionSummary(item);
  }

  private itemLines(): string {
    return this.inquiry.items()
      .map(i => {
        if (i.kind === 'diamond') return `- ${i.name}`;
        const opts = InquiryService.optionSummary(i);
        const custom = i.customization ? `\n  Customization: ${i.customization}` : '';
        return `- ${i.name} (${i.sku})${opts ? ` — ${opts}` : ''}${custom}`;
      })
      .join('\n');
  }

  whatsappMessage(): string {
    return `Hello Lincroft Village Jewelers, I would like information about:\n${this.itemLines()}`;
  }

  emailBodyText(): string {
    return `Hello,\n\nI would like information about:\n${this.itemLines()}\n`;
  }
}
