import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The store's logo (diamond + "Lincroft Village Jewelers"), from the original artwork.
 * Files live in public/images/brand/ (made from the client's original PNG):
 *   logo-navy-*   → on light backgrounds (header, menus)
 *   logo-white-*  → on navy / dark backgrounds (footer)
 *   logo-original-* → original maroon colour (search engines, sharing)
 */
@Component({
  selector: 'app-logo',
  imports: [RouterLink],
  template: `
    <a
      routerLink="/"
      class="logo"
      [class.compact]="compact()"
      [class.footer]="size() === 'large'"
      [class.left]="align() === 'left'"
      aria-label="Lincroft Village Jewelers — home"
      title="Lincroft Village Jewelers — home">
      <picture>
        <source type="image/webp" [attr.srcset]="file() + '-320.webp 320w, ' + file() + '-640.webp 640w'" sizes="(max-width: 640px) 80px, 140px" />
        <img
          [src]="file() + '-640.png'"
          alt="Lincroft Village Jewelers"
          width="640"
          height="403"
          decoding="async"
          [attr.loading]="size() === 'large' ? 'lazy' : null"
          [attr.fetchpriority]="size() === 'large' ? 'low' : 'high'" />
      </picture>
    </a>
  `,
  styles: [`
    :host {
      display: inline-flex;
    }

    .logo {
      display: inline-flex;
      align-items: center;
      line-height: 0;
      text-decoration: none;
      transition: opacity 0.28s ease;
    }

    .logo:hover {
      opacity: 0.78;
    }

    picture {
      display: block;
    }

    img {
      display: block;
      width: auto;
      height: 60px;
      transition: height 0.3s ease;
    }

    .compact img {
      height: 50px;
    }

    .footer img {
      height: 46px;
    }

    @media (max-width: 640px) {
      img {
        height: 50px;
      }

      .compact img {
        height: 44px;
      }

      .footer img {
        height: 46px;
      }
    }
  `]
})
export class LogoComponent {
  /** dark = navy logo for light backgrounds; light = white logo for navy backgrounds. */
  readonly tone = input<'dark' | 'light'>('dark');
  readonly compact = input(false);
  readonly align = input<'center' | 'left'>('left');
  /** 'large' for the footer. */
  readonly size = input<'normal' | 'large'>('normal');

  readonly file = computed(() => `/images/brand/logo-${this.tone() === 'light' ? 'white' : 'navy'}`);
}
