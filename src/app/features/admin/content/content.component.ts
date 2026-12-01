import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { HomeContent, InstagramPost, ServiceOffering, Testimonial } from '../../../core/models';
import { ContentService } from '../../../core/services/content.service';
import { ToastService } from '../../../core/services/toast.service';
import { optionalSlug, optionalText, optionalUrl, requiredText, requiredUrl, wholeNumber } from '../../../core/utils/form-validators';
import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

type ContentTab = 'home' | 'testimonials' | 'services' | 'instagram';

@Component({
  selector: 'app-admin-content',
  imports: [ReactiveFormsModule, AppIconComponent, FieldErrorComponent],
  template: `
    <div class="admin-page">
      <h1>Content</h1>
      <nav class="tabs">
        <button type="button" [class.on]="tab() === 'home'" (click)="tab.set('home')">Home</button>
        <button type="button" [class.on]="tab() === 'testimonials'" (click)="tab.set('testimonials')">Testimonials</button>
        <button type="button" [class.on]="tab() === 'services'" (click)="tab.set('services')">Services</button>
        <button type="button" [class.on]="tab() === 'instagram'" (click)="tab.set('instagram')">Instagram</button>
      </nav>

      @if (tab() === 'home') {
        <form [formGroup]="homeForm" (ngSubmit)="saveHome()" novalidate>
          <div class="form-grid">
            <div class="field">
              <label>Hero eyebrow <span class="opt-tag">optional</span></label>
              <input formControlName="heroEyebrow" maxlength="60" />
              <app-field-error [control]="homeForm.controls.heroEyebrow" label="Hero eyebrow" />
            </div>
            <div class="field full">
              <label>Hero title <span class="opt-tag">optional</span></label>
              <input formControlName="heroTitle" maxlength="120" />
              <app-field-error [control]="homeForm.controls.heroTitle" label="Hero title" />
            </div>
            <div class="field full">
              <label>Hero subtitle <span class="opt-tag">optional</span></label>
              <textarea formControlName="heroSubtitle" maxlength="300"></textarea>
              <app-field-error [control]="homeForm.controls.heroSubtitle" label="Hero subtitle" />
            </div>
            <div class="field full">
              <label>Hero image URL <span class="opt-tag">optional</span></label>
              <input formControlName="heroImage" inputmode="url" placeholder="https://… or /images/…" />
              <app-field-error [control]="homeForm.controls.heroImage" label="Hero image URL" />
            </div>
            <div class="field full">
              <label>About excerpt <span class="opt-tag">optional</span></label>
              <textarea formControlName="aboutExcerpt" maxlength="600"></textarea>
              <app-field-error [control]="homeForm.controls.aboutExcerpt" label="About excerpt" />
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save home content' }}</button>
          </div>
        </form>
      }

      @if (tab() === 'testimonials') {
        <form [formGroup]="testimonialForm" (ngSubmit)="saveTestimonial()" novalidate>
          <div class="form-head">
            <p class="eyebrow">{{ testimonialId ? 'Editing testimonial' : 'New testimonial' }}</p>
            @if (testimonialId) {
              <button type="button" class="btn btn-ghost btn-sm" (click)="resetTestimonial()">Cancel edit</button>
            }
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Name</label>
              <input formControlName="name" maxlength="60" />
              <app-field-error [control]="testimonialForm.controls.name" label="Name" />
            </div>
            <div class="field">
              <label>Location <span class="opt-tag">optional</span></label>
              <input formControlName="location" maxlength="60" placeholder="e.g. Holmdel, NJ" />
              <app-field-error [control]="testimonialForm.controls.location" label="Location" />
            </div>
            <div class="field">
              <label>Rating (1–5)</label>
              <input type="number" min="1" max="5" step="1" formControlName="rating" />
              <app-field-error [control]="testimonialForm.controls.rating" label="Rating" />
            </div>
            <div class="field">
              <label>Sort</label>
              <input type="number" min="0" step="1" formControlName="sortOrder" />
              <app-field-error [control]="testimonialForm.controls.sortOrder" label="Sort" />
            </div>
            <div class="field full">
              <label>Quote</label>
              <textarea formControlName="quote" maxlength="600"></textarea>
              <app-field-error [control]="testimonialForm.controls.quote" label="Quote" />
            </div>
            <div class="field full checks">
              <label class="check"><input type="checkbox" formControlName="active" /> Active</label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : (testimonialId ? 'Update' : 'Create') + ' testimonial' }}</button>
          </div>
        </form>
        <table>
          <tr><th>Name</th><th>Rating</th><th>Status</th><th></th></tr>
          @for (row of testimonials(); track row.id) {
            <tr [class.editing]="testimonialId === row.id">
              <td>{{ row.name }}</td>
              <td>{{ row.rating }}</td>
              <td>{{ row.active ? 'Active' : 'Hidden' }}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="icon-btn icon-tip" data-tip="Edit" (click)="editTestimonial(row)" aria-label="Edit">
                    <app-icon name="pencil" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                  <button type="button" class="icon-btn icon-tip danger" data-tip="Delete" (click)="removeTestimonial(row)" aria-label="Delete">
                    <app-icon name="trash-2" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                </div>
              </td>
            </tr>
          }
        </table>
      }

      @if (tab() === 'services') {
        <form [formGroup]="serviceForm" (ngSubmit)="saveService()" novalidate>
          <div class="form-head">
            <p class="eyebrow">{{ serviceId ? 'Editing service' : 'New service' }}</p>
            @if (serviceId) {
              <button type="button" class="btn btn-ghost btn-sm" (click)="resetService()">Cancel edit</button>
            }
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Title</label>
              <input formControlName="title" maxlength="80" />
              <app-field-error [control]="serviceForm.controls.title" label="Title" />
            </div>
            <div class="field">
              <label>Slug <span class="opt-tag">optional</span></label>
              <input formControlName="slug" maxlength="100" placeholder="auto from title" />
              <app-field-error [control]="serviceForm.controls.slug" label="Slug" />
            </div>
            <div class="field">
              <label>Sort</label>
              <input type="number" min="0" step="1" formControlName="sortOrder" />
              <app-field-error [control]="serviceForm.controls.sortOrder" label="Sort" />
            </div>
            <div class="field full">
              <label>Summary <span class="opt-tag">optional</span></label>
              <input formControlName="summary" maxlength="160" />
              <app-field-error [control]="serviceForm.controls.summary" label="Summary" />
            </div>
            <div class="field full">
              <label>Description <span class="opt-tag">optional</span></label>
              <textarea formControlName="description" maxlength="1500"></textarea>
              <app-field-error [control]="serviceForm.controls.description" label="Description" />
            </div>
            <div class="field full">
              <label>Image URL <span class="opt-tag">optional</span></label>
              <input formControlName="imageUrl" inputmode="url" placeholder="https://… or /images/…" />
              <app-field-error [control]="serviceForm.controls.imageUrl" label="Image URL" />
            </div>
            <div class="field full checks">
              <label class="check"><input type="checkbox" formControlName="active" /> Active</label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : (serviceId ? 'Update' : 'Create') + ' service' }}</button>
          </div>
        </form>
        <table>
          <tr><th>Title</th><th>Slug</th><th>Status</th><th></th></tr>
          @for (row of services(); track row.id) {
            <tr [class.editing]="serviceId === row.id">
              <td>{{ row.title }}</td>
              <td>{{ row.slug }}</td>
              <td>{{ row.active ? 'Active' : 'Hidden' }}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="icon-btn icon-tip" data-tip="Edit" (click)="editService(row)" aria-label="Edit">
                    <app-icon name="pencil" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                  <button type="button" class="icon-btn icon-tip danger" data-tip="Delete" (click)="removeService(row)" aria-label="Delete">
                    <app-icon name="trash-2" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                </div>
              </td>
            </tr>
          }
        </table>
      }

      @if (tab() === 'instagram') {
        <form [formGroup]="instagramForm" (ngSubmit)="saveInstagram()" novalidate>
          <div class="form-head">
            <p class="eyebrow">{{ instagramId ? 'Editing post' : 'New post' }}</p>
            @if (instagramId) {
              <button type="button" class="btn btn-ghost btn-sm" (click)="resetInstagram()">Cancel edit</button>
            }
          </div>
          <div class="form-grid">
            <div class="field full">
              <label>Image URL</label>
              <input formControlName="imageUrl" inputmode="url" placeholder="https://… or /images/…" />
              <app-field-error [control]="instagramForm.controls.imageUrl" label="Image URL" />
            </div>
            <div class="field">
              <label>Alt text <span class="opt-tag">optional</span></label>
              <input formControlName="alt" maxlength="140" placeholder="What the photo shows" />
              <app-field-error [control]="instagramForm.controls.alt" label="Alt text" />
            </div>
            <div class="field">
              <label>Link <span class="opt-tag">optional</span></label>
              <input formControlName="href" inputmode="url" placeholder="https://instagram.com/p/…" />
              <app-field-error [control]="instagramForm.controls.href" label="Link" />
            </div>
            <div class="field">
              <label>Sort</label>
              <input type="number" min="0" step="1" formControlName="sortOrder" />
              <app-field-error [control]="instagramForm.controls.sortOrder" label="Sort" />
            </div>
            <div class="field full checks">
              <label class="check"><input type="checkbox" formControlName="active" /> Active</label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : (instagramId ? 'Update' : 'Create') + ' post' }}</button>
          </div>
        </form>
        <table>
          <tr><th>Image</th><th>Alt</th><th>Status</th><th></th></tr>
          @for (row of instagram(); track row.id) {
            <tr [class.editing]="instagramId === row.id">
              <td>{{ row.imageUrl }}</td>
              <td>{{ row.alt }}</td>
              <td>{{ row.active ? 'Active' : 'Hidden' }}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="icon-btn icon-tip" data-tip="Edit" (click)="editInstagram(row)" aria-label="Edit">
                    <app-icon name="pencil" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                  <button type="button" class="icon-btn icon-tip danger" data-tip="Delete" (click)="removeInstagram(row)" aria-label="Delete">
                    <app-icon name="trash-2" [size]="15" [strokeWidth]="1.8"></app-icon>
                  </button>
                </div>
              </td>
            </tr>
          }
        </table>
      }
    </div>
  `,
  styles: [`
    .tabs { display: flex; gap: 0.4rem; flex-wrap: wrap; margin: 0 0 1.2rem; }
    .tabs button { background: none; border: 1px solid var(--lvj-line); padding: 0.4rem 0.8rem; cursor: pointer; }
    .tabs button.on { border-color: var(--lvj-gold-deep); color: var(--lvj-gold-deep); }
    .form-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 1rem; }
    table { width: 100%; margin-top: 2rem; border-collapse: collapse; background: #fff; border-radius: var(--lvj-radius); overflow: hidden; }
    th, td { text-align: left; padding: 0.85rem 0.7rem; border-bottom: 1px solid var(--lvj-line); }
    tr.editing { background: rgba(58, 95, 189, 0.1); }
  `]
})
export class AdminContentComponent implements OnInit {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmationService);
  private readonly fb = inject(FormBuilder);
  readonly tab = signal<ContentTab>('home');
  readonly testimonials = signal<Testimonial[]>([]);
  readonly services = signal<ServiceOffering[]>([]);
  readonly instagram = signal<InstagramPost[]>([]);
  readonly saving = signal(false);
  testimonialId: string | null = null;
  serviceId: string | null = null;
  instagramId: string | null = null;

  readonly homeForm = this.fb.nonNullable.group({
    heroEyebrow: ['', [optionalText(60)]],
    heroTitle: ['', [optionalText(120)]],
    heroSubtitle: ['', [optionalText(300)]],
    heroImage: ['', [optionalUrl(true)]],
    aboutExcerpt: ['', [optionalText(600)]]
  });

  readonly testimonialForm = this.fb.nonNullable.group({
    name: ['', [requiredText(2, 60)]],
    location: ['', [optionalText(60)]],
    quote: ['', [requiredText(10, 600)]],
    rating: [5, [wholeNumber(1, 5)]],
    active: [true],
    sortOrder: [0, [wholeNumber(0, 9999)]]
  });

  readonly serviceForm = this.fb.nonNullable.group({
    title: ['', [requiredText(2, 80)]],
    slug: ['', [optionalSlug]],
    summary: ['', [optionalText(160)]],
    description: ['', [optionalText(1500)]],
    imageUrl: ['', [optionalUrl(true)]],
    active: [true],
    sortOrder: [0, [wholeNumber(0, 9999)]]
  });

  readonly instagramForm = this.fb.nonNullable.group({
    imageUrl: ['', [requiredUrl(true)]],
    alt: ['', [optionalText(140)]],
    href: ['', [optionalUrl()]],
    active: [true],
    sortOrder: [0, [wholeNumber(0, 9999)]]
  });

  ngOnInit(): void {
    this.content.home().subscribe(home => this.patchHome(home));
    this.reloadLists();
  }

  private patchHome(home: HomeContent): void {
    this.homeForm.reset({
      heroEyebrow: home.heroEyebrow ?? '',
      heroTitle: home.heroTitle ?? '',
      heroSubtitle: home.heroSubtitle ?? '',
      heroImage: home.heroImage ?? '',
      aboutExcerpt: home.aboutExcerpt ?? ''
    });
  }

  private reloadLists(): void {
    this.content.adminTestimonials().subscribe(list => this.testimonials.set(list));
    this.content.adminServices().subscribe(list => this.services.set(list));
    this.content.adminInstagram().subscribe(list => this.instagram.set(list));
  }

  /** Stops the save and shows every error when the form is not valid. */
  private invalid(form: FormGroup): boolean {
    if (form.valid) return false;
    form.markAllAsTouched();
    this.toast.error('Please check the highlighted fields.');
    return true;
  }

  /** Runs a save request with the button disabled, then shows the result. */
  private run<T>(req: Observable<T>, success: string, done: (res: T) => void, failure: string): void {
    this.saving.set(true);
    req.subscribe({
      next: res => {
        this.saving.set(false);
        this.toast.success(success);
        done(res);
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || failure);
      }
    });
  }

  private confirmDelete(what: string, action: () => void): void {
    this.confirm.confirm({
      header: 'Delete?',
      message: `Delete ${what}? This can’t be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: action
    });
  }

  // ── Home ──
  saveHome(): void {
    if (this.invalid(this.homeForm)) return;
    const v = this.homeForm.getRawValue();
    this.run(this.content.updateHome({
      heroEyebrow: v.heroEyebrow.trim() || undefined,
      heroTitle: v.heroTitle.trim() || undefined,
      heroSubtitle: v.heroSubtitle.trim() || undefined,
      heroImage: v.heroImage.trim() || undefined,
      aboutExcerpt: v.aboutExcerpt.trim() || undefined
    }), 'Home content saved', home => this.patchHome(home), 'Unable to save home content.');
  }

  // ── Testimonials ──
  editTestimonial(row: Testimonial): void {
    this.testimonialId = row.id;
    this.testimonialForm.reset({
      name: row.name, location: row.location ?? '', quote: row.quote,
      rating: row.rating, active: row.active, sortOrder: row.sortOrder
    });
  }

  resetTestimonial(): void {
    this.testimonialId = null;
    this.testimonialForm.reset({ name: '', location: '', quote: '', rating: 5, active: true, sortOrder: 0 });
  }

  saveTestimonial(): void {
    if (this.invalid(this.testimonialForm)) return;
    const v = this.testimonialForm.getRawValue();
    const payload = {
      name: v.name.trim(),
      location: v.location.trim() || undefined,
      quote: v.quote.trim(),
      rating: Number(v.rating),
      active: v.active,
      sortOrder: Number(v.sortOrder)
    };
    const editing = !!this.testimonialId;
    const req = this.testimonialId
      ? this.content.updateTestimonial(this.testimonialId, payload)
      : this.content.createTestimonial(payload);
    this.run(req, editing ? 'Testimonial updated' : 'Testimonial created', () => {
      this.resetTestimonial();
      this.reloadLists();
    }, 'Unable to save testimonial.');
  }

  removeTestimonial(row: Testimonial): void {
    this.confirmDelete(`the testimonial from “${row.name}”`, () =>
      this.content.deleteTestimonial(row.id).subscribe({
        next: () => {
          this.toast.success('Testimonial removed');
          if (this.testimonialId === row.id) this.resetTestimonial();
          this.reloadLists();
        },
        error: err => this.toast.error(err.error?.message || 'Unable to delete.')
      }));
  }

  // ── Services ──
  editService(row: ServiceOffering): void {
    this.serviceId = row.id;
    this.serviceForm.reset({
      title: row.title,
      slug: row.slug,
      summary: row.summary ?? '',
      description: row.description ?? '',
      imageUrl: row.imageUrl ?? '',
      active: row.active,
      sortOrder: row.sortOrder
    });
  }

  resetService(): void {
    this.serviceId = null;
    this.serviceForm.reset({ title: '', slug: '', summary: '', description: '', imageUrl: '', active: true, sortOrder: 0 });
  }

  saveService(): void {
    if (this.invalid(this.serviceForm)) return;
    const v = this.serviceForm.getRawValue();
    const payload = {
      title: v.title.trim(),
      slug: v.slug.trim() || undefined,
      summary: v.summary.trim() || undefined,
      description: v.description.trim() || undefined,
      imageUrl: v.imageUrl.trim() || undefined,
      active: v.active,
      sortOrder: Number(v.sortOrder)
    };
    const editing = !!this.serviceId;
    const req = this.serviceId
      ? this.content.updateService(this.serviceId, payload)
      : this.content.createService(payload);
    this.run(req, editing ? 'Service updated' : 'Service created', () => {
      this.resetService();
      this.reloadLists();
    }, 'Unable to save service.');
  }

  removeService(row: ServiceOffering): void {
    this.confirmDelete(`the service “${row.title}”`, () =>
      this.content.deleteService(row.id).subscribe({
        next: () => {
          this.toast.success('Service removed');
          if (this.serviceId === row.id) this.resetService();
          this.reloadLists();
        },
        error: err => this.toast.error(err.error?.message || 'Unable to delete.')
      }));
  }

  // ── Instagram ──
  editInstagram(row: InstagramPost): void {
    this.instagramId = row.id;
    this.instagramForm.reset({
      imageUrl: row.imageUrl,
      alt: row.alt ?? '',
      href: row.href ?? '',
      active: row.active,
      sortOrder: row.sortOrder
    });
  }

  resetInstagram(): void {
    this.instagramId = null;
    this.instagramForm.reset({ imageUrl: '', alt: '', href: '', active: true, sortOrder: 0 });
  }

  saveInstagram(): void {
    if (this.invalid(this.instagramForm)) return;
    const v = this.instagramForm.getRawValue();
    const payload = {
      imageUrl: v.imageUrl.trim(),
      alt: v.alt.trim() || undefined,
      href: v.href.trim() || undefined,
      active: v.active,
      sortOrder: Number(v.sortOrder)
    };
    const editing = !!this.instagramId;
    const req = this.instagramId
      ? this.content.updateInstagram(this.instagramId, payload)
      : this.content.createInstagram(payload);
    this.run(req, editing ? 'Post updated' : 'Post added', () => {
      this.resetInstagram();
      this.reloadLists();
    }, 'Unable to save post.');
  }

  removeInstagram(row: InstagramPost): void {
    this.confirmDelete('this Instagram post', () =>
      this.content.deleteInstagram(row.id).subscribe({
        next: () => {
          this.toast.success('Post removed');
          if (this.instagramId === row.id) this.resetInstagram();
          this.reloadLists();
        },
        error: err => this.toast.error(err.error?.message || 'Unable to delete.')
      }));
  }
}
