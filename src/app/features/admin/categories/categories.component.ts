import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { Category } from '../../../core/models';
import { CategoryService } from '../../../core/services/category.service';
import { MediaService } from '../../../core/services/media.service';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/services/toast.service';
import { optionalSlug, optionalText, optionalUrl, requiredText, wholeNumber } from '../../../core/utils/form-validators';
import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

@Component({
  selector: 'app-admin-categories',
  imports: [ReactiveFormsModule, AppIconComponent, FieldErrorComponent],
  template: `
    <div class="admin-page">
      <h1>Categories</h1>
      <form #formPanel class="editor" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-head">
          <p class="eyebrow">{{ editingId ? 'Editing category' : 'New category' }}</p>
          @if (editingId) {
            <button type="button" class="btn btn-ghost btn-sm" (click)="cancelEdit()">Cancel edit</button>
          }
        </div>
        <div class="form-grid">
          <div class="field">
            <label>Name</label>
            <input formControlName="name" maxlength="80" />
            <app-field-error [control]="form.controls.name" label="Name" />
          </div>
          <div class="field">
            <label>Slug <span class="opt-tag">optional</span></label>
            <input formControlName="slug" maxlength="100" placeholder="auto from name" />
            <app-field-error [control]="form.controls.slug" label="Slug" />
          </div>
          <div class="field">
            <label>Parent</label>
            <select formControlName="parentId">
              <option value="">Top level</option>
              @for (cat of parents(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>Sort</label>
            <input type="number" min="0" step="1" formControlName="sortOrder" />
            <app-field-error [control]="form.controls.sortOrder" label="Sort" />
          </div>
          <div class="field full">
            <label>Description <span class="opt-tag">optional</span></label>
            <textarea formControlName="description" maxlength="1000"></textarea>
            <app-field-error [control]="form.controls.description" label="Description" />
          </div>
          <div class="field full">
            <label>Photo <span class="opt-tag">optional</span></label>
            <div class="photo">
              <div class="photo-preview" [class.empty]="!form.controls.imageUrl.value">
                @if (uploading()) {
                  <span class="photo-progress"><span [style.width.%]="progress()"></span></span>
                  <small>Uploading {{ progress() }}%</small>
                } @else if (form.controls.imageUrl.value) {
                  <img [src]="form.controls.imageUrl.value" alt="Category photo preview" (error)="previewBroken.set(true)" (load)="previewBroken.set(false)" />
                  @if (previewBroken()) { <small class="broken">This photo can’t be loaded</small> }
                } @else {
                  <app-icon name="image" [size]="26" [strokeWidth]="1.4"></app-icon>
                  <small>No photo — the built-in one is used</small>
                }
              </div>
              <div class="photo-side">
                <div class="photo-buttons">
                  <label class="btn btn-sm" [class.disabled]="uploading() || saving()">
                    <app-icon name="upload" [size]="14" [strokeWidth]="1.9"></app-icon>
                    {{ form.controls.imageUrl.value ? 'Replace photo' : 'Upload photo' }}
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden [disabled]="uploading() || saving()" (change)="onPhoto($event)" />
                  </label>
                  @if (form.controls.imageUrl.value && !uploading()) {
                    <button type="button" class="btn btn-ghost btn-sm" (click)="removePhoto()">Remove photo</button>
                  }
                </div>
                <p class="photo-hint">
                  @if (form.controls.parentId.value) {
                    Subcategory photos aren’t shown on the homepage tiles — only top-level categories are.
                  } @else if (isRingCategory()) {
                    Rings is the tall centre tile on the homepage: upload about 1600 × 2000 px (portrait), or a 1600 × 1600 square with the piece centred.
                  } @else {
                    Shown on the homepage “Our categories” tiles: upload a 1600 × 1600 square with the piece centred.
                  }
                  JPG, PNG or WebP, up to {{ maxMb }} MB. A plain light background looks best.
                </p>
                @if (pendingUpload()) {
                  <p class="photo-note">New photo ready — click <b>{{ editingId ? 'Update' : 'Create' }} category</b> to save it.</p>
                }
                <details class="photo-link">
                  <summary>Use a link instead</summary>
                  <input formControlName="imageUrl" inputmode="url" placeholder="https://… or /images/…" />
                  <app-field-error [control]="form.controls.imageUrl" label="Image link" />
                </details>
              </div>
            </div>
          </div>
          <div class="field full checks">
            <label class="check"><input type="checkbox" formControlName="active" /> Active</label>
            <label class="check"><input type="checkbox" formControlName="megaMenu" /> Mega menu</label>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn" type="submit" [disabled]="saving() || uploading()">{{ saving() ? 'Saving…' : uploading() ? 'Uploading photo…' : (editingId ? 'Update' : 'Create') + ' category' }}</button>
        </div>
      </form>
      <table>
        <tr><th class="th-photo"><span class="sr-only">Photo</span></th><th>Name</th><th>Parent</th><th>Status</th><th></th></tr>
        @for (cat of categories(); track cat.id) {
          <tr [class.editing]="editingId === cat.id">
            <td class="td-photo">
              <span class="mini" [class.none]="!cat.imageUrl" [attr.title]="cat.imageUrl ? 'Has a photo' : 'No photo (built-in used)'">
                @if (cat.imageUrl) { <img [src]="cat.imageUrl" alt="" loading="lazy" /> } @else { <app-icon name="image-off" [size]="14" [strokeWidth]="1.6"></app-icon> }
              </span>
            </td>
            <td>{{ cat.name }}</td>
            <td>{{ parentName(cat.parentId) }}</td>
            <td>{{ cat.active ? 'Active' : 'Hidden' }}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-tip" data-tip="Edit" (click)="edit(cat)" aria-label="Edit">
                  <app-icon name="pencil" [size]="15" [strokeWidth]="1.8"></app-icon>
                </button>
                <button type="button" class="icon-btn icon-tip danger" data-tip="Delete" (click)="remove(cat)" aria-label="Delete">
                  <app-icon name="trash-2" [size]="15" [strokeWidth]="1.8"></app-icon>
                </button>
              </div>
            </td>
          </tr>
        }
      </table>
    </div>
  `,
  styles: [`
    .editor {
      background: #fff;
      border: 1px solid var(--lvj-line);
      border-radius: var(--lvj-radius);
      padding: 1.25rem;
      margin-bottom: 1.5rem;
    }
    .form-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    table { width: 100%; margin-top: 0.5rem; border-collapse: collapse; background: var(--lvj-panel); border-radius: var(--lvj-radius); overflow: hidden; }
    th, td { text-align: left; padding: 0.85rem 0.7rem; border-bottom: 1px solid var(--lvj-line); }
    tr.editing { background: rgba(58, 95, 189, 0.1); }

    /* photo field */
    .photo {
      display: grid;
      grid-template-columns: 180px minmax(0, 1fr);
      gap: 1rem;
      align-items: start;
    }
    .photo-preview {
      position: relative;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 0.4rem;
      aspect-ratio: 4 / 5;
      border-radius: 12px;
      overflow: hidden;
      background: #f3f6fb;
      border: 1px solid var(--lvj-line);
      color: var(--lvj-muted);
      text-align: center;
      padding: 0.5rem;
    }
    .photo-preview.empty { border-style: dashed; }
    .photo-preview img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .photo-preview small { position: relative; font-size: 0.74rem; line-height: 1.35; }
    .photo-preview .broken {
      align-self: end;
      padding: 0.2rem 0.5rem;
      border-radius: 6px;
      background: #f8e6e4;
      color: #a03c32;
    }
    .photo-progress {
      width: 80%;
      height: 5px;
      border-radius: 5px;
      background: var(--lvj-line);
      overflow: hidden;
    }
    .photo-progress span { display: block; height: 100%; background: var(--lvj-navy); transition: width 0.2s ease; }
    .photo-side { display: grid; gap: 0.6rem; min-width: 0; }
    .photo-buttons { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .photo-buttons .btn { display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; }
    .photo-buttons .disabled { opacity: 0.5; pointer-events: none; }
    .photo-hint { margin: 0; font-size: 0.8rem; line-height: 1.5; color: var(--lvj-muted); }
    .photo-note {
      margin: 0;
      padding: 0.5rem 0.7rem;
      border-radius: 8px;
      background: #e7effa;
      color: #1f4f91;
      font-size: 0.8rem;
    }
    .photo-link summary { cursor: pointer; font-size: 0.8rem; color: var(--lvj-muted); }
    .photo-link input { margin-top: 0.45rem; }

    .th-photo, .td-photo { width: 56px; }
    .mini {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 8px;
      overflow: hidden;
      background: #f3f6fb;
      border: 1px solid var(--lvj-line);
      color: #a3adbb;
    }
    .mini img { width: 100%; height: 100%; object-fit: cover; }
    .mini.none { border-style: dashed; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

    @media (max-width: 640px) {
      .photo { grid-template-columns: minmax(0, 1fr); }
      .photo-preview { max-width: 220px; }
    }
  `]
})
export class AdminCategoriesComponent implements OnInit {
  @ViewChild('formPanel') formPanel?: ElementRef<HTMLElement>;

  private readonly api = inject(CategoryService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly categories = signal<Category[]>([]);
  editingId: string | null = null;
  private readonly confirm = inject(ConfirmationService);
  readonly saving = signal(false);
  private readonly media = inject(MediaService);
  readonly maxMb = environment.media.maxImageSizeMb;
  // photo upload state
  readonly uploading = signal(false);
  readonly progress = signal(0);
  /** A photo was uploaded but the category isn't saved yet (staging URL — must be saved to keep it). */
  readonly pendingUpload = signal(false);
  readonly previewBroken = signal(false);
  readonly form = this.fb.nonNullable.group({
    name: ['', [requiredText(2, 80)]],
    slug: ['', [optionalSlug]],
    description: ['', [optionalText(1000)]],
    imageUrl: ['', [optionalUrl(true)]],
    parentId: [''],
    sortOrder: [0, [wholeNumber(0, 9999)]],
    active: [true],
    megaMenu: [false]
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.adminList().subscribe(list => this.categories.set(list));
  }

  parents(): Category[] {
    return this.categories().filter(c => !c.parentId && c.id !== this.editingId);
  }

  parentName(id?: string | null): string {
    return id ? this.categories().find(c => c.id === id)?.name ?? '' : '—';
  }

  edit(cat: Category): void {
    this.editingId = cat.id;
    this.form.patchValue({ ...cat, description: cat.description ?? '', imageUrl: cat.imageUrl ?? '', parentId: cat.parentId ?? '' });
    this.pendingUpload.set(false);
    this.previewBroken.set(false);
    this.scrollToForm();
  }

  /** The homepage Rings tile is tall — its hint asks for a portrait photo. */
  isRingCategory(): boolean {
    const v = this.form.controls;
    return /^rings?$/i.test(v.name.value.trim()) || /^rings?$/i.test(v.slug.value.trim());
  }

  onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const error = this.media.validate(file, 'image');
    if (error) {
      this.toast.error(error);
      return;
    }
    this.uploading.set(true);
    this.progress.set(0);
    this.media.upload(file, 'image').subscribe({
      next: state => {
        this.progress.set(state.progress);
        if (state.media?.url) {
          this.uploading.set(false);
          this.previewBroken.set(false);
          this.form.controls.imageUrl.setValue(state.media.url);
          this.form.controls.imageUrl.markAsDirty();
          this.pendingUpload.set(true);
        }
      },
      error: () => {
        this.uploading.set(false);
        this.toast.error('Upload failed. Please try again.');
      }
    });
  }

  removePhoto(): void {
    this.form.controls.imageUrl.setValue('');
    this.form.controls.imageUrl.markAsDirty();
    this.pendingUpload.set(false);
    this.previewBroken.set(false);
  }

  cancelEdit(): void {
    this.editingId = null;
    this.resetForm();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please check the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    const name = v.name.trim();
    const duplicate = this.categories().some(c =>
      c.id !== this.editingId && c.name.trim().toLowerCase() === name.toLowerCase() && (c.parentId ?? '') === v.parentId);
    if (duplicate) {
      this.toast.error(`A category named “${name}” already exists here.`);
      return;
    }
    // PUT replaces these fields: always send the current photo back (null = remove it)
    const payload = {
      name,
      slug: v.slug.trim() || undefined,
      description: v.description.trim() || null,
      imageUrl: v.imageUrl.trim() || null,
      parentId: v.parentId || null,
      sortOrder: Number(v.sortOrder),
      active: v.active,
      megaMenu: v.megaMenu
    };
    const editing = !!this.editingId;
    const req = this.editingId ? this.api.update(this.editingId, payload) : this.api.create(payload);
    this.saving.set(true);
    req.subscribe({
      next: saved => {
        this.saving.set(false);
        this.pendingUpload.set(false);
        // the server moved an uploaded photo to permanent storage — use its URL, not the upload one
        if (saved) {
          this.categories.update(list => list.map(c => (c.id === saved.id ? { ...c, ...saved } : c)));
        }
        this.toast.success(`“${name}” ${editing ? 'updated' : 'created'}.`, 'Category saved');
        this.editingId = null;
        this.resetForm();
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || 'Unable to save category.');
      }
    });
  }

  remove(cat: Category): void {
    const children = this.categories().filter(c => c.parentId === cat.id).length;
    this.confirm.confirm({
      header: 'Delete category?',
      message: children
        ? `“${cat.name}” has ${children} subcategor${children === 1 ? 'y' : 'ies'}. Delete it anyway?`
        : `Delete “${cat.name}”? This can’t be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.remove(cat.id).subscribe({
        next: () => {
          this.toast.success(`“${cat.name}” deleted.`, 'Category removed');
          if (this.editingId === cat.id) {
            this.editingId = null;
            this.resetForm();
          }
          this.load();
        },
        error: err => this.toast.error(err.error?.message || 'Unable to delete category.')
      })
    });
  }

  private resetForm(): void {
    this.pendingUpload.set(false);
    this.previewBroken.set(false);
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      parentId: '',
      sortOrder: 0,
      active: true,
      megaMenu: false
    });
  }

  private scrollToForm(): void {
    queueMicrotask(() => {
      this.formPanel?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const stage = document.querySelector('.stage') as HTMLElement | null;
      if (stage && this.formPanel) {
        const top = this.formPanel.nativeElement.offsetTop - 12;
        stage.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    });
  }
}
