import { Component, inject } from '@angular/core';
import { ConfigurationService } from '../../../core/services/configuration.service';
import { buildWhatsAppUrl } from '../../../core/utils/slug';
import { AppIconComponent } from '../../icons/lvj-icons';

@Component({
  selector: 'app-whatsapp-float',
  imports: [AppIconComponent],
  template: `
    <a class="wa" [href]="href()" target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
      <app-icon name="message-circle" [size]="22" [strokeWidth]="1.6"></app-icon>
    </a>
  `,
  styles: [`
    .wa {
      position: fixed;
      right: 1.15rem;
      /* --lvj-float-offset: set by pages with a bottom bar (product page) */
      bottom: calc(1.15rem + var(--lvj-float-offset, 0px));
      z-index: 60;
      width: 54px;
      height: 54px;
      transition: bottom 0.3s ease;
      border-radius: 999px;
      background: #25d366;
      color: #fff;
      display: grid;
      place-items: center;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.18);
      transition: transform 0.3s var(--lvj-ease), box-shadow 0.3s ease;
    }
    @media (max-width: 640px) {
      .wa {
        right: 0.85rem;
        bottom: calc(0.85rem + var(--lvj-float-offset, 0px));
        width: 48px;
        height: 48px;
      }
    }
    .wa:hover {
      transform: translateY(-3px) scale(1.04);
      box-shadow: 0 16px 32px rgba(0, 0, 0, 0.22);
    }
  `]
})
export class WhatsAppFloatComponent {
  private readonly config = inject(ConfigurationService);

  href(): string {
    const phone = this.config.whatsAppNumber() || '17325550142';
    return buildWhatsAppUrl(phone, 'Hello Lincroft Village Jewelers, I have a quick question.');
  }
}
