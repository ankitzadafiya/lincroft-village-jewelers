import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { BUILT_IN_GALLERY, galleryCardUrl, galleryFullUrl } from '../../../core/catalog/store-gallery';
import { GalleryPhoto } from '../../../core/models';
import { ContentService } from '../../../core/services/content.service';
import { AppIconComponent } from '../../icons/lvj-icons';

interface Slide {
  key: string;
  card: string;
  full: string;
  caption: string;
  alt: string;
}

/** Built-in files are stored as "-lg"; cards use the lighter "-sm" copy. */
const BUILT_IN_LG = /^\/images\/gallery\/([a-z0-9-]+)-lg\.webp$/;

/**
 * Homepage "Moments" gallery — store photos and happy customers.
 * Two rows glide slowly in opposite directions (pause on hover / when off screen);
 * any photo opens full size. Photos come from Admin → Store gallery, falling back
 * to the built-in set when the server has none yet.
 */
@Component({
  selector: 'app-store-gallery',
  imports: [AppIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './store-gallery.component.html',
  styleUrl: './store-gallery.component.scss'
})
export class StoreGalleryComponent implements OnInit, OnDestroy {
  private readonly content = inject(ContentService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly slides = signal<Slide[]>(BUILT_IN_GALLERY.map(p => ({
    key: p.name,
    card: galleryCardUrl(p.name),
    full: galleryFullUrl(p.name),
    caption: p.caption,
    alt: p.alt
  })));

  /** One row with every photo; very small sets repeat until the row has at least 8 cards (wider than any screen). */
  readonly row = computed(() => this.buildRow());
  /** Speed: about 7 s per card, so long rows don't race. */
  readonly dur = computed(() => Math.max(28, this.row().length * 7));

  /** Animations only run while the section is on screen. */
  readonly running = signal(false);
  readonly openIndex = signal<number | null>(null);
  readonly current = computed(() => {
    const i = this.openIndex();
    return i === null ? null : this.slides()[i] ?? null;
  });

  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private observer?: IntersectionObserver;
  private opener: HTMLElement | null = null;

  ngOnInit(): void {
    this.content.gallery().subscribe({
      next: list => {
        const visible = (list ?? []).filter(p => p.active && p.imageUrl).sort((a, b) => a.sortOrder - b.sortOrder);
        if (visible.length) this.slides.set(visible.map(p => this.toSlide(p)));
      },
      error: () => { /* server has no gallery yet: keep the built-in photos */ }
    });

    if (typeof IntersectionObserver === 'undefined') {
      this.running.set(true);
      return;
    }
    this.observer = new IntersectionObserver(([e]) => this.running.set(e.isIntersecting), { rootMargin: '120px 0px' });
    this.observer.observe(this.host.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    document.documentElement.classList.remove('lvj-lightbox-lock');
  }

  open(index: number, event: Event): void {
    this.opener = event.currentTarget as HTMLElement;
    this.openIndex.set(index);
    document.documentElement.classList.add('lvj-lightbox-lock');
    setTimeout(() => this.closeBtn()?.nativeElement.focus(), 60);
  }

  close(): void {
    if (this.openIndex() === null) return;
    this.openIndex.set(null);
    document.documentElement.classList.remove('lvj-lightbox-lock');
    this.opener?.focus();
  }

  step(delta: number): void {
    const i = this.openIndex();
    if (i === null) return;
    const n = this.slides().length;
    this.openIndex.set((i + delta + n) % n);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.openIndex() === null) return;
    if (e.key === 'Escape') this.close();
    else if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
  }

  private buildRow(): { s: Slide; i: number; k: string }[] {
    const all = this.slides();
    const n = all.length;
    if (!n) return [];
    const order = Array.from({ length: n }, (_, j) => j);
    const out: number[] = [];
    while (out.length < Math.max(8, n)) out.push(...order);
    return out.map((i, pos) => ({ s: all[i], i, k: `${all[i].key}-${pos}` }));
  }

  private toSlide(p: GalleryPhoto): Slide {
    const builtIn = p.imageUrl.match(BUILT_IN_LG);
    return {
      key: p.id,
      card: builtIn ? galleryCardUrl(builtIn[1]) : p.imageUrl,
      full: p.imageUrl,
      caption: p.caption?.trim() || '',
      alt: p.alt?.trim() || p.caption?.trim() || 'Lincroft Village Jewelers'
    };
  }
}
