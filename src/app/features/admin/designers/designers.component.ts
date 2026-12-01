import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { Designer } from '../../../core/models';
import { DesignerService } from '../../../core/services/designer.service';
import { ToastService } from '../../../core/services/toast.service';
import { optionalSlug, optionalText, optionalUrl, requiredText, wholeNumber } from '../../../core/utils/form-validators';
import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

@Component({
  selector: 'app-admin-designers',
  imports: [ReactiveFormsModule, AppIconComponent, FieldErrorComponent],
  template: `
    <div class="admin-page">
      <h1>Designers</h1>
      <form #formPanel class="editor" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-head">
          <p class="eyebrow">{{ editingId ? 'Editing designer' : 'New designer' }}</p>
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
            <label>Image URL <span class="opt-tag">optional</span></label>
            <input formControlName="imageUrl" inputmode="url" placeholder="https://… or /images/…" />
            <app-field-error [control]="form.controls.imageUrl" label="Image URL" />
          </div>
          <div class="field full checks">
            <label class="check"><input type="checkbox" formControlName="active" /> Active</label>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : (editingId ? 'Update' : 'Create') + ' designer' }}</button>
        </div>
      </form>
      <table>
        <tr><th>Name</th><th>Status</th><th></th></tr>
        @for (designer of designers(); track designer.id) {
          <tr [class.editing]="editingId === designer.id">
            <td>{{ designer.name }}</td>
            <td>{{ designer.active ? 'Active' : 'Hidden' }}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-tip" data-tip="Edit" (click)="edit(designer)" aria-label="Edit">
                  <app-icon name="pencil" [size]="15" [strokeWidth]="1.8"></app-icon>
                </button>
                <button type="button" class="icon-btn icon-tip danger" data-tip="Delete" (click)="remove(designer)" aria-label="Delete">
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
  `]
})
export class AdminDesignersComponent implements OnInit {
  @ViewChild('formPanel') formPanel?: ElementRef<HTMLElement>;

  private readonly api = inject(DesignerService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly designers = signal<Designer[]>([]);
  editingId: string | null = null;
  private readonly confirm = inject(ConfirmationService);
  readonly saving = signal(false);
  readonly form = this.fb.nonNullable.group({
    name: ['', [requiredText(2, 80)]],
    slug: ['', [optionalSlug]],
    description: ['', [optionalText(1000)]],
    imageUrl: ['', [optionalUrl(true)]],
    sortOrder: [0, [wholeNumber(0, 9999)]],
    active: [true]
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.adminList().subscribe(list => this.designers.set(list));
  }

  edit(designer: Designer): void {
    this.editingId = designer.id;
    this.form.patchValue({
      name: designer.name,
      slug: designer.slug,
      description: designer.description ?? '',
      imageUrl: designer.imageUrl ?? '',
      sortOrder: 0,
      active: designer.active
    });
    this.scrollToForm();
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
    if (this.designers().some(d => d.id !== this.editingId && d.name.trim().toLowerCase() === name.toLowerCase())) {
      this.toast.error(`A designer named “${name}” already exists.`);
      return;
    }
    const payload = {
      name,
      slug: v.slug.trim() || undefined,
      description: v.description.trim() || undefined,
      imageUrl: v.imageUrl.trim() || undefined,
      sortOrder: Number(v.sortOrder),
      active: v.active
    };
    const editing = !!this.editingId;
    const req = this.editingId ? this.api.update(this.editingId, payload) : this.api.create(payload);
    this.saving.set(true);
    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(`“${name}” ${editing ? 'updated' : 'created'}.`, 'Designer saved');
        this.editingId = null;
        this.resetForm();
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || 'Unable to save designer.');
      }
    });
  }

  remove(designer: Designer): void {
    this.confirm.confirm({
      header: 'Delete designer?',
      message: `Delete “${designer.name}”? Products keep their other details. This can’t be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.remove(designer.id).subscribe({
        next: () => {
          this.toast.success(`“${designer.name}” deleted.`, 'Designer removed');
          if (this.editingId === designer.id) {
            this.editingId = null;
            this.resetForm();
          }
          this.load();
        },
        error: err => this.toast.error(err.error?.message || 'Unable to delete designer.')
      })
    });
  }

  private resetForm(): void {
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      sortOrder: 0,
      active: true
    });
  }

  private scrollToForm(): void {
    queueMicrotask(() => {
      const stage = document.querySelector('.stage') as HTMLElement | null;
      if (stage && this.formPanel) {
        const top = this.formPanel.nativeElement.offsetTop - 12;
        stage.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      } else {
        this.formPanel?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }
}
