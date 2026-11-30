import { Component, OnInit, WritableSignal, computed, inject, signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { SITE_MEDIA_GROUPS, SITE_MEDIA_SLOTS, SiteMediaGroup, SiteMediaSlot } from '../../../core/catalog/site-media';
import { MediaService } from '../../../core/services/media.service';
import { SiteMediaService } from '../../../core/services/site-media.service';
import { ToastService } from '../../../core/services/toast.service';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

/** A freshly uploaded file waiting for "Save". */
interface Pending {
  url: string;
  mediaId: string | null;
}

type Filter = 'all' | SiteMediaGroup;

@Component({
  selector: 'app-admin-site-images',
  imports: [AppIconComponent],
  templateUrl: './site-images.component.html',
  styleUrl: './site-images.component.scss'
})
export class AdminSiteImagesComponent implements OnInit {
  readonly siteMedia = inject(SiteMediaService);
  private readonly media = inject(MediaService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmationService);

  readonly groups = SITE_MEDIA_GROUPS;
  readonly total = SITE_MEDIA_SLOTS.length;

  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly filter = signal<Filter>('all');

  /** Per-slot UI state. */
  readonly progress = signal<Record<string, number>>({});
  readonly pending = signal<Record<string, Pending>>({});
  readonly saving = signal<Record<string, boolean>>({});

  readonly visibleGroups = computed(() =>
    this.groups
      .filter(g => this.filter() === 'all' || this.filter() === g.key)
      .map(g => ({ ...g, slots: SITE_MEDIA_SLOTS.filter(s => s.group === g.key) })));

  readonly customCount = computed(() =>
    SITE_MEDIA_SLOTS.filter(s => this.siteMedia.isCustom(s.key)).length);

  countFor(group: SiteMediaGroup): number {
    return SITE_MEDIA_SLOTS.filter(s => s.group === group).length;
  }

  ngOnInit(): void {
    this.siteMedia.adminList().subscribe({
      next: () => this.loading.set(false),
      error: err => {
        this.loading.set(false);
        this.loadError.set(
          err?.status === 404
            ? 'The server does not support Site images yet. You can look around, but saving will work once the backend update is live.'
            : 'Could not load the current site images. Showing the built-in defaults.'
        );
      }
    });
  }

  /** What the card shows: pending upload → current custom → default. */
  previewUrl(slot: SiteMediaSlot): string {
    return this.pending()[slot.key]?.url || this.siteMedia.url(slot.key);
  }

  isCustom(slot: SiteMediaSlot): boolean {
    return this.siteMedia.isCustom(slot.key);
  }

  updatedAt(slot: SiteMediaSlot): string | null {
    return this.siteMedia.overrides()[slot.key]?.updatedAt ?? null;
  }

  accept(slot: SiteMediaSlot): string {
    return slot.kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4,video/webm';
  }

  onFile(slot: SiteMediaSlot, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const error = this.media.validate(file, slot.kind);
    if (error) {
      this.toast.error(error);
      return;
    }
    this.setState(this.progress, slot.key, 0);
    this.media.upload(file, slot.kind).subscribe({
      next: state => {
        this.setState(this.progress, slot.key, state.progress);
        if (state.media) {
          this.clearState(this.progress, slot.key);
          this.setState(this.pending, slot.key, { url: state.media.url, mediaId: state.media.id ?? null });
        }
      },
      error: () => {
        this.clearState(this.progress, slot.key);
        this.toast.error('Upload failed. Please try again.');
      }
    });
  }

  cancel(slot: SiteMediaSlot): void {
    this.clearState(this.pending, slot.key);
  }

  save(slot: SiteMediaSlot): void {
    const p = this.pending()[slot.key];
    if (!p) return;
    this.setState(this.saving, slot.key, true);
    this.siteMedia.save(slot.key, { url: p.url, type: slot.kind, mediaId: p.mediaId }).subscribe({
      next: () => {
        this.clearState(this.saving, slot.key);
        this.clearState(this.pending, slot.key);
        this.toast.success(`${slot.label} updated on the site.`);
      },
      error: err => {
        this.clearState(this.saving, slot.key);
        this.toast.error(err?.error?.message || 'Could not save. Please try again.');
      }
    });
  }

  reset(slot: SiteMediaSlot): void {
    this.confirm.confirm({
      header: 'Use the original?',
      message: `“${slot.label}” will go back to the built-in ${slot.kind}. Your uploaded file is not deleted from the server.`,
      acceptLabel: 'Use original',
      rejectLabel: 'Cancel',
      accept: () => {
        this.setState(this.saving, slot.key, true);
        this.siteMedia.reset(slot.key).subscribe({
          next: () => {
            this.clearState(this.saving, slot.key);
            this.toast.success(`${slot.label} is back to the original.`);
          },
          error: err => {
            this.clearState(this.saving, slot.key);
            this.toast.error(err?.error?.message || 'Could not reset. Please try again.');
          }
        });
      }
    });
  }

  private setState<T>(store: WritableSignal<Record<string, T>>, key: string, value: T): void {
    store.update(all => ({ ...all, [key]: value }));
  }

  private clearState<T>(store: WritableSignal<Record<string, T>>, key: string): void {
    store.update(all => {
      const next = { ...all };
      delete next[key];
      return next;
    });
  }
}
