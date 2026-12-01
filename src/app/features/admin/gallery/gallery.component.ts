import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { forkJoin } from 'rxjs';
import { BUILT_IN_GALLERY, galleryCardUrl, galleryFullUrl } from '../../../core/catalog/store-gallery';
import { GalleryPhoto, GalleryPhotoWrite } from '../../../core/models';
import { ContentService } from '../../../core/services/content.service';
import { MediaService } from '../../../core/services/media.service';
import { ToastService } from '../../../core/services/toast.service';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

/** A file being uploaded right now (shown as a progress tile). */
interface Uploading {
  id: number;
  name: string;
  progress: number;
}

const BUILT_IN_LG = /^\/images\/gallery\/([a-z0-9-]+)-lg\.webp$/;
const MAX_CAPTION = 80;

/**
 * Admin → Store gallery: the photos in the homepage "Moments" section
 * (store photos, happy customers, events). Upload, caption, hide/show,
 * reorder and delete. Backend contract: BACKEND_STORE_GALLERY.md.
 */
@Component({
  selector: 'app-admin-gallery',
  imports: [AppIconComponent],
  templateUrl: './gallery.component.html',
  styleUrl: './gallery.component.scss'
})
export class AdminGalleryComponent implements OnInit {
  private readonly content = inject(ContentService);
  private readonly media = inject(MediaService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmationService);

  readonly maxCaption = MAX_CAPTION;
  readonly builtIn = BUILT_IN_GALLERY.map(p => ({ ...p, card: galleryCardUrl(p.name) }));

  readonly photos = signal<GalleryPhoto[]>([]);
  readonly loading = signal(true);
  /** Server has no gallery endpoints yet (404). */
  readonly unsupported = signal(false);
  readonly loadError = signal('');
  readonly uploads = signal<Uploading[]>([]);
  /** Row ids with a save in flight. */
  readonly busy = signal<Record<string, boolean>>({});
  readonly importing = signal(false);
  /** Unsaved caption edits, by row id. */
  readonly drafts = signal<Record<string, string>>({});

  readonly visibleCount = computed(() => this.photos().filter(p => p.active).length);
  private uploadSeq = 0;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.content.adminGallery().subscribe({
      next: list => {
        this.photos.set([...(list ?? [])].sort((a, b) => a.sortOrder - b.sortOrder));
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        if (err?.status === 404) this.unsupported.set(true);
        else this.loadError.set('Could not load the gallery. Please refresh the page.');
      }
    });
  }

  thumb(p: GalleryPhoto): string {
    const m = p.imageUrl.match(BUILT_IN_LG);
    return m ? galleryCardUrl(m[1]) : p.imageUrl;
  }

  // ── Upload new photos (several at once) ──
  onFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    for (const file of files) {
      const error = this.media.validate(file, 'image');
      if (error) {
        this.toast.error(`${file.name}: ${error}`);
        continue;
      }
      this.uploadOne(file);
    }
  }

  private uploadOne(file: File): void {
    const id = ++this.uploadSeq;
    this.uploads.update(list => [...list, { id, name: file.name, progress: 0 }]);
    const done = () => this.uploads.update(list => list.filter(u => u.id !== id));
    this.media.upload(file, 'image').subscribe({
      next: state => {
        this.uploads.update(list => list.map(u => (u.id === id ? { ...u, progress: state.progress } : u)));
        if (!state.media) return;
        const nextOrder = this.photos().reduce((max, p) => Math.max(max, p.sortOrder), -1) + 1;
        this.content.createGalleryPhoto({
          imageUrl: state.media.url,
          mediaId: state.media.id ?? null,
          caption: null,
          active: true,
          sortOrder: nextOrder
        }).subscribe({
          next: row => {
            done();
            this.photos.update(list => [...list, row].sort((a, b) => a.sortOrder - b.sortOrder));
            this.toast.success('Photo added to the homepage gallery.');
          },
          error: err => {
            done();
            this.toast.error(err?.error?.message || 'Could not add the photo. Please try again.');
          }
        });
      },
      error: () => {
        done();
        this.toast.error(`${file.name}: upload failed. Please try again.`);
      }
    });
  }

  // ── Replace the photo of an existing row ──
  onReplace(row: GalleryPhoto, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const error = this.media.validate(file, 'image');
    if (error) {
      this.toast.error(error);
      return;
    }
    this.setBusy(row.id, true);
    this.media.upload(file, 'image').subscribe({
      next: state => {
        if (!state.media) return;
        this.save(row, { imageUrl: state.media.url, mediaId: state.media.id ?? null }, 'Photo replaced.');
      },
      error: () => {
        this.setBusy(row.id, false);
        this.toast.error('Upload failed. Please try again.');
      }
    });
  }

  // ── Caption ──
  captionOf(row: GalleryPhoto): string {
    return this.drafts()[row.id] ?? row.caption ?? '';
  }

  onCaption(row: GalleryPhoto, value: string): void {
    this.drafts.update(d => ({ ...d, [row.id]: value.slice(0, MAX_CAPTION) }));
  }

  captionChanged(row: GalleryPhoto): boolean {
    const d = this.drafts()[row.id];
    return d !== undefined && d.trim() !== (row.caption ?? '').trim();
  }

  saveCaption(row: GalleryPhoto): void {
    if (!this.captionChanged(row)) return;
    const caption = (this.drafts()[row.id] ?? '').trim() || null;
    this.save(row, { caption }, 'Caption saved.', () =>
      this.drafts.update(d => {
        const { [row.id]: _, ...rest } = d;
        return rest;
      }));
  }

  // ── Show / hide ──
  toggle(row: GalleryPhoto): void {
    this.save(row, { active: !row.active }, row.active ? 'Photo hidden from the homepage.' : 'Photo shown on the homepage.');
  }

  // ── Order: move one place left / right ──
  move(row: GalleryPhoto, delta: -1 | 1): void {
    const list = [...this.photos()];
    const i = list.findIndex(p => p.id === row.id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const renumbered = list.map((p, idx) => ({ ...p, sortOrder: idx }));
    const changed = renumbered.filter(p => this.photos().find(o => o.id === p.id)?.sortOrder !== p.sortOrder);
    const previous = this.photos();
    this.photos.set(renumbered); // move straight away, roll back if saving fails
    forkJoin(changed.map(p => this.content.updateGalleryPhoto(p.id, this.writeOf(p)))).subscribe({
      error: () => {
        this.photos.set(previous);
        this.toast.error('Could not change the order. Please try again.');
      }
    });
  }

  // ── Delete ──
  remove(row: GalleryPhoto): void {
    this.confirm.confirm({
      header: 'Delete this photo?',
      message: 'It will be removed from the homepage gallery. This cannot be undone.',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.setBusy(row.id, true);
        this.content.deleteGalleryPhoto(row.id).subscribe({
          next: () => {
            this.photos.update(list => list.filter(p => p.id !== row.id));
            this.toast.success('Photo deleted.');
          },
          error: err => {
            this.setBusy(row.id, false);
            this.toast.error(err?.error?.message || 'Could not delete. Please try again.');
          }
        });
      }
    });
  }

  /** First run: copy the built-in photos into the list so each can be edited or removed. */
  importBuiltIn(): void {
    this.importing.set(true);
    const start = this.photos().length;
    forkJoin(BUILT_IN_GALLERY.map((p, i) => this.content.createGalleryPhoto({
      imageUrl: galleryFullUrl(p.name),
      caption: p.caption,
      alt: p.alt,
      active: true,
      sortOrder: start + i
    }))).subscribe({
      next: rows => {
        this.importing.set(false);
        this.photos.update(list => [...list, ...rows].sort((a, b) => a.sortOrder - b.sortOrder));
        this.toast.success(`${rows.length} photos added. You can now edit, hide or delete each one.`);
      },
      error: err => {
        this.importing.set(false);
        this.toast.error(err?.error?.message || 'Could not add the built-in photos. Please try again.');
        this.load();
      }
    });
  }

  isBusy(row: GalleryPhoto): boolean {
    return !!this.busy()[row.id];
  }

  private save(row: GalleryPhoto, patch: Partial<GalleryPhotoWrite>, message: string, after?: () => void): void {
    this.setBusy(row.id, true);
    this.content.updateGalleryPhoto(row.id, { ...this.writeOf(row), ...patch }).subscribe({
      next: saved => {
        this.setBusy(row.id, false);
        this.photos.update(list => list.map(p => (p.id === row.id ? { ...p, ...saved } : p)));
        after?.();
        this.toast.success(message);
      },
      error: err => {
        this.setBusy(row.id, false);
        this.toast.error(err?.error?.message || 'Could not save. Please try again.');
      }
    });
  }

  private writeOf(p: GalleryPhoto): GalleryPhotoWrite {
    return {
      imageUrl: p.imageUrl,
      caption: p.caption ?? null,
      alt: p.alt ?? null,
      active: p.active,
      sortOrder: p.sortOrder,
      mediaId: p.mediaId ?? null
    };
  }

  private setBusy(id: string, on: boolean): void {
    this.busy.update(b => ({ ...b, [id]: on }));
  }
}
