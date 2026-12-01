
import {
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  input,
  signal,
  untracked
} from '@angular/core';
import { ProductMedia } from '../../../core/models';
import { ImgFallbackDirective } from '../../directives/img-fallback.directive';

const VIDEO_FILE = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

type GalleryItem =
  | { kind: 'image'; media: ProductMedia }
  | { kind: 'video'; media: ProductMedia };

@Component({
  selector: 'app-product-gallery',
  imports: [ImgFallbackDirective],
  templateUrl: './product-gallery.component.html',
  styleUrl: './product-gallery.component.scss'
})
export class ProductGalleryComponent implements OnDestroy {
  readonly images = input<ProductMedia[]>([]);
  readonly videos = input<ProductMedia[]>([]);

  readonly activeIndex = signal(0);
  readonly lightboxOpen = signal(false);

  private touchStartX = 0;
  private touchStartY = 0;

  readonly items = computed<GalleryItem[]>(() => {
    const imgs = (this.images() ?? [])
      .filter(m => !!m?.url)
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(media => ({ kind: 'image' as const, media }));

    const vids = (this.videos() ?? [])
      .filter(m => !!m?.url)
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(media => ({ kind: 'video' as const, media }));

    return [...imgs, ...vids];
  });

  readonly current = computed(() => this.items()[this.activeIndex()] ?? null);

  constructor() {
    // A new photo set (e.g. the customer picked another metal color) starts at the first photo.
    effect(() => {
      this.items();
      untracked(() => this.activeIndex.set(0));
    });

    effect(() => {
      // lock <html> (the page scrolls there, not on <body>)
      document.documentElement.classList.toggle('lvj-lightbox-lock', this.lightboxOpen());
    });
  }

  /**
   * A usable picture for a video (thumbnail / poster), or null.
   * Some imported videos come with the .mp4 itself as `thumbnailUrl`, which an <img> or
   * `poster` can't show — then we show the video's own first frame instead.
   */
  posterOf(media: ProductMedia): string | null {
    const t = media.thumbnailUrl?.trim();
    if (!t || t === media.url || VIDEO_FILE.test(t)) return null;
    return t;
  }

  /** Video URL that opens on a real frame (not black) when there is no poster image. */
  frameSrc(media: ProductMedia): string {
    return media.url.includes('#') ? media.url : `${media.url}#t=0.1`;
  }

  thumbLabel(item: GalleryItem): string {
    if (item.kind === 'video') {
      return item.media.alt || 'Play product video';
    }
    return item.media.alt || 'View image';
  }

  select(index: number): void {
    this.activeIndex.set(index);
  }

  shift(dir: number): void {
    const list = this.items();
    if (!list.length) return;
    const next = (this.activeIndex() + dir + list.length) % list.length;
    this.activeIndex.set(next);
  }

  openLightbox(): void {
    if (!this.items().length) return;
    this.lightboxOpen.set(true);
  }

  closeLightbox(): void {
    this.lightboxOpen.set(false);
  }

  onTouchStart(event: TouchEvent): void {
    const touch = event.changedTouches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
  }

  onTouchEnd(event: TouchEvent): void {
    const touch = event.changedTouches[0];
    const dx = touch.clientX - this.touchStartX;
    const dy = touch.clientY - this.touchStartY;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    this.shift(dx > 0 ? -1 : 1);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.lightboxOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeLightbox();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.shift(-1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.shift(1);
    }
  }

  ngOnDestroy(): void {
    document.documentElement.classList.remove('lvj-lightbox-lock');
  }
}
