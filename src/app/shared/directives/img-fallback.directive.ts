import { Directive, ElementRef, HostListener, inject, input } from '@angular/core';

/**
 * Swaps a broken image for a backup URL once (e.g. a missing thumbnail →
 * the full-size photo). Usage: <img [src]="thumb || url" [appImgFallback]="url" />
 */
@Directive({
  selector: 'img[appImgFallback]'
})
export class ImgFallbackDirective {
  readonly appImgFallback = input<string | null | undefined>('');
  private readonly el = inject(ElementRef<HTMLImageElement>);

  @HostListener('error')
  onError(): void {
    const img = this.el.nativeElement;
    const backup = this.appImgFallback();
    if (!backup || img.dataset['fallbackUsed'] === '1' || img.src === backup) return;
    img.dataset['fallbackUsed'] = '1';
    img.src = backup;
  }
}
