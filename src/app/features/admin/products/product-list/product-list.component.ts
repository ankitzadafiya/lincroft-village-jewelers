import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService } from 'primeng/api';
import { Subject, Subscription, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
import { Category, Product, ProductListQuery, ProductStatus } from '../../../../core/models';
import { AdminProductService } from '../../../../core/services/admin-product.service';
import { CategoryService } from '../../../../core/services/category.service';
import { ToastService } from '../../../../core/services/toast.service';
import { AppIconComponent } from '../../../../shared/icons/lvj-icons';
import { ProductFormComponent } from '../product-form/product-form.component';
import { BulkEditComponent, BulkView } from '../bulk-edit/bulk-edit.component';

type StatusFilter = '' | ProductStatus;
type SortKey = NonNullable<ProductListQuery['sort']>;
type ViewMode = 'list' | 'grid';

interface CategoryNode {
  cat: Category;
  children: Category[];
}

const PAGE_SIZES = [25, 50, 100] as const;
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'name_desc', label: 'Name Z–A' },
  { value: 'price_asc', label: 'Price low → high' },
  { value: 'price_desc', label: 'Price high → low' }
];
const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Live' },
  { value: 'inactive', label: 'Hidden' },
  { value: 'archived', label: 'Archived' }
];

/**
 * Admin → Products. Built for big catalogs (600+ pieces):
 * category sidebar with live counts (→ subcategories), status tabs, search, sort,
 * list / grid view, photos in every row, paging, and the whole view kept in the URL.
 */
@Component({
  selector: 'app-admin-product-list',
  imports: [DialogModule, ProductFormComponent, BulkEditComponent, AppIconComponent],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.scss'
})
export class AdminProductListComponent implements OnInit, OnDestroy {
  private readonly admin = inject(AdminProductService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly pageSizes = PAGE_SIZES;
  readonly sorts = SORTS;
  readonly statuses = STATUSES;

  // ── View state (mirrored in the URL) ──
  readonly cat = signal<string | null>(null);
  readonly sub = signal<string | null>(null);
  readonly status = signal<StatusFilter>('');
  readonly q = signal('');
  readonly sort = signal<SortKey>('newest');
  readonly view = signal<ViewMode>('list');
  readonly page = signal(1);
  readonly pageSize = signal<number>(25);

  // ── Data ──
  readonly products = signal<Product[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly categories = signal<Category[]>([]);
  /** product counts by category slug ('' = all), for the current status tab */
  readonly counts = signal<Record<string, number>>({});
  readonly expanded = signal<string | null>(null);

  // ── Dialogs / selection ──
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly bulkOpen = signal(false);
  /** Ticked products, kept across pages and filters. */
  readonly selected = signal<Map<string, Product>>(new Map());
  readonly selectedIds = computed(() => [...this.selected().keys()]);
  readonly busyRow = signal<string | null>(null);

  readonly tree = computed<CategoryNode[]>(() => {
    const all = this.categories();
    return all
      .filter(c => !c.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map(cat => ({
        cat,
        children: all.filter(c => c.parentId === cat.id).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      }));
  });

  readonly catBySlug = computed(() => new Map(this.categories().map(c => [c.slug, c])));
  readonly catById = computed(() => new Map(this.categories().map(c => [c.id, c])));

  /** Heading for the current view, e.g. "Rings › Engagement rings". */
  readonly title = computed(() => {
    const c = this.cat() ? this.catBySlug().get(this.cat()!) : null;
    const s = this.sub() ? this.catBySlug().get(this.sub()!) : null;
    if (s && c) return { main: s.name, parent: c.name };
    if (c) return { main: c.name, parent: null };
    return { main: 'All products', parent: null };
  });

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly rangeLabel = computed(() => {
    const t = this.total();
    if (!t) return '0 products';
    const from = (this.page() - 1) * this.pageSize() + 1;
    const to = Math.min(t, this.page() * this.pageSize());
    return `${from}–${to} of ${t}`;
  });
  /** Compact page list: 1 … 4 5 6 … 20 */
  readonly pageList = computed<(number | '…')[]>(() => {
    const n = this.pageCount();
    const p = this.page();
    if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
    const out: (number | '…')[] = [1];
    const from = Math.max(2, p - 1);
    const to = Math.min(n - 1, p + 1);
    if (from > 2) out.push('…');
    for (let i = from; i <= to; i++) out.push(i);
    if (to < n - 1) out.push('…');
    out.push(n);
    return out;
  });

  readonly allOnPageSelected = computed(() =>
    this.products().length > 0 && this.products().every(p => this.selected().has(p.id)));
  readonly someOnPageSelected = computed(() =>
    !this.allOnPageSelected() && this.products().some(p => this.selected().has(p.id)));

  readonly filtersActive = computed(() => !!(this.q() || this.status() || this.cat()));

  /** What "current view" means for Bulk edit. */
  readonly bulkView = computed<BulkView | null>(() => {
    const category = this.sub() || this.cat();
    if (!category && !this.q() && !this.status()) return null;
    const parts: string[] = [];
    if (category) parts.push(this.title().parent ? `${this.title().parent} › ${this.title().main}` : this.title().main);
    if (this.status()) parts.push(STATUSES.find(s => s.value === this.status())!.label.toLowerCase());
    if (this.q()) parts.push(`“${this.q()}”`);
    return {
      label: parts.join(' · '),
      count: this.total(),
      filter: { q: this.q() || undefined, category: category || undefined, status: this.status() || undefined }
    };
  });

  /** Category ids for "New product" while browsing a category. */
  readonly newDefaults = computed(() => {
    const c = this.cat() ? this.catBySlug().get(this.cat()!) : null;
    const s = this.sub() ? this.catBySlug().get(this.sub()!) : null;
    return { categoryId: c?.id ?? null, subcategoryId: s?.id ?? null };
  });

  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();
  private subs: Subscription[] = [];

  ngOnInit(): void {
    this.readUrl();
    this.categoriesApi.adminList().subscribe({
      next: list => {
        this.categories.set(list ?? []);
        if (this.cat()) this.expanded.set(this.cat());
        this.loadCounts();
      },
      error: () => this.toast.error('Could not load categories.')
    });

    // one request at a time: a newer filter cancels the older request
    this.subs.push(
      this.reload$.pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.admin.list(this.query()).pipe(catchError(() => {
            this.toast.error('Could not load products.');
            return of({ data: [] as Product[], total: 0 });
          }));
        })
      ).subscribe(res => {
        this.products.set(res.data ?? []);
        this.total.set(res.total ?? 0);
        this.loading.set(false);
        // a filter can leave us past the last page
        if (this.page() > 1 && !res.data?.length && (res.total ?? 0) > 0) {
          this.page.set(this.pageCount());
          this.refresh();
        }
      }),
      this.search$.pipe(debounceTime(300)).subscribe(text => {
        this.q.set(text.trim());
        this.page.set(1);
        this.refresh();
      })
    );
    this.reload$.next();

    // "New product" from the dashboard opens the form straight away
    if (this.route.snapshot.queryParamMap.get('new')) {
      this.openCreate();
      this.writeUrl(); // drops ?new=1 so a refresh doesn't reopen it
    }
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  // ── Filters ──
  pickCategory(slug: string | null): void {
    this.cat.set(slug);
    this.sub.set(null);
    this.expanded.set(slug);
    this.page.set(1);
    this.refresh();
    if (slug) this.loadSubCounts(slug);
  }

  pickSub(parent: string, slug: string): void {
    this.cat.set(parent);
    this.sub.set(this.sub() === slug ? null : slug);
    this.page.set(1);
    this.refresh();
  }

  toggleExpand(slug: string, event: Event): void {
    event.stopPropagation();
    const open = this.expanded() === slug ? null : slug;
    this.expanded.set(open);
    if (open) this.loadSubCounts(open);
  }

  pickStatus(value: StatusFilter): void {
    if (this.status() === value) return;
    this.status.set(value);
    this.page.set(1);
    this.refresh();
    this.loadCounts();
  }

  onSearch(value: string): void {
    this.search$.next(value);
  }

  clearSearch(input: HTMLInputElement): void {
    input.value = '';
    this.q.set('');
    this.page.set(1);
    this.refresh();
  }

  pickSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
    this.page.set(1);
    this.refresh();
  }

  pickPageSize(event: Event): void {
    this.pageSize.set(Number((event.target as HTMLSelectElement).value));
    this.page.set(1);
    this.refresh();
  }

  setView(mode: ViewMode): void {
    this.view.set(mode);
    this.writeUrl();
  }

  goPage(p: number | '…'): void {
    if (p === '…' || p < 1 || p > this.pageCount() || p === this.page()) return;
    this.page.set(p);
    this.refresh();
    document.querySelector('.pl-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  clearFilters(input?: HTMLInputElement): void {
    if (input) input.value = '';
    this.q.set('');
    this.status.set('');
    this.cat.set(null);
    this.sub.set(null);
    this.page.set(1);
    this.refresh();
    this.loadCounts();
  }

  // ── Selection ──
  isSelected(p: Product): boolean {
    return this.selected().has(p.id);
  }

  toggleSelect(p: Product): void {
    const next = new Map(this.selected());
    if (next.has(p.id)) next.delete(p.id);
    else next.set(p.id, p);
    this.selected.set(next);
  }

  togglePage(): void {
    const next = new Map(this.selected());
    if (this.allOnPageSelected()) this.products().forEach(p => next.delete(p.id));
    else this.products().forEach(p => next.set(p.id, p));
    this.selected.set(next);
  }

  clearSelection(): void {
    this.selected.set(new Map());
  }

  // ── Row helpers ──
  /** Works with the full admin product and with the shorter storefront list item. */
  thumb(p: Product): string | null {
    const images = (p.images ?? []).filter(m => m.type !== 'video');
    const img = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0]
      ?? (p as Product & { primaryImage?: { url: string; thumbnailUrl?: string } | null }).primaryImage
      ?? null;
    return img ? img.thumbnailUrl || img.url : null;
  }

  categoryLabel(p: Product): string {
    const item = p as Product & { categoryName?: string; subcategoryName?: string | null };
    const c = this.catById().get(p.categoryId)?.name ?? item.categoryName;
    const s = p.subcategoryId ? this.catById().get(p.subcategoryId)?.name : item.subcategoryName;
    return [c, s].filter(Boolean).join(' › ') || '—';
  }

  statusLabel(s: ProductStatus | undefined | null): string {
    return s === 'active' ? 'Live' : s === 'inactive' ? 'Hidden' : s === 'archived' ? 'Archived' : '';
  }

  money(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);
  }

  /** e.g. "10K–18K · $540 – $790" */
  karatRange(p: Product): string {
    const list = p.options?.karatPrices ?? [];
    const prices = list.map(k => k.price).filter((x): x is number => x != null);
    if (list.length < 2 || !prices.length) return '';
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const label = `${list[0].karat}–${list[list.length - 1].karat}`;
    return min === max ? label : `${label} · ${this.money(min)} – ${this.money(max)}`;
  }

  updated(p: Product): string {
    const d = new Date(p.updatedAt);
    if (Number.isNaN(d.getTime())) return '';
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }

  count(slug: string): number | null {
    const v = this.counts()[slug];
    return v === undefined ? null : v;
  }

  // ── Actions ──
  openCreate(): void {
    this.editingId.set(null);
    this.formOpen.set(true);
  }

  openEdit(row: Product): void {
    this.editingId.set(row.id);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  onDialogVisible(visible: boolean): void {
    if (!visible) this.closeForm();
    else this.formOpen.set(true);
  }

  onSaved(): void {
    this.closeForm();
    this.refresh(false);
    this.loadCounts();
  }

  openBulk(): void {
    this.bulkOpen.set(true);
  }

  onBulkApplied(): void {
    this.bulkOpen.set(false);
    this.clearSelection();
    this.refresh(false);
    this.loadCounts();
  }

  toggle(row: Product): void {
    const status: ProductStatus = row.status === 'active' ? 'inactive' : 'active';
    this.busyRow.set(row.id);
    this.admin.setStatus(row.id, status).subscribe({
      next: () => {
        this.busyRow.set(null);
        this.toast.success(status === 'active' ? `${row.name} is live on the store.` : `${row.name} is hidden from the store.`);
        this.refresh(false);
        this.loadCounts();
      },
      error: () => {
        this.busyRow.set(null);
        this.toast.error('Could not change the status.');
      }
    });
  }

  archive(row: Product): void {
    this.confirm.confirm({
      header: 'Archive product?',
      message: `“${row.name}” will be removed from the store and moved to Archived. You can bring it back later.`,
      acceptLabel: 'Archive',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.admin.archive(row.id).subscribe({
        next: () => {
          this.toast.success('Product archived.');
          const next = new Map(this.selected());
          next.delete(row.id);
          this.selected.set(next);
          this.refresh(false);
          this.loadCounts();
        },
        error: () => this.toast.error('Could not archive the product.')
      })
    });
  }

  // ── Internals ──
  private query(): ProductListQuery {
    return {
      q: this.q() || undefined,
      category: this.sub() || this.cat() || undefined,
      status: this.status() || undefined,
      sort: this.sort(),
      page: this.page(),
      pageSize: this.pageSize()
    };
  }

  private refresh(writeUrl = true): void {
    if (writeUrl) this.writeUrl();
    this.reload$.next();
  }

  /** Counts per top-level category (+ "all") for the current status tab. */
  private loadCounts(): void {
    const status = this.status() || undefined;
    const slugs = ['', ...this.tree().map(n => n.cat.slug)];
    forkJoin(slugs.map(slug =>
      this.admin.list({ category: slug || undefined, status, page: 1, pageSize: 1 }).pipe(
        map(r => [slug, r.total ?? 0] as const),
        catchError(() => of([slug, -1] as const))
      )
    )).subscribe(pairs => {
      const next: Record<string, number> = {};
      pairs.forEach(([slug, n]) => { if (n >= 0) next[slug] = n; });
      this.counts.set(next);
      const open = this.expanded();
      if (open) this.loadSubCounts(open);
    });
  }

  private loadSubCounts(parentSlug: string): void {
    const node = this.tree().find(n => n.cat.slug === parentSlug);
    if (!node?.children.length) return;
    const status = this.status() || undefined;
    forkJoin(node.children.map(c =>
      this.admin.list({ category: c.slug, status, page: 1, pageSize: 1 }).pipe(
        map(r => [c.slug, r.total ?? 0] as const),
        catchError(() => of([c.slug, -1] as const))
      )
    )).subscribe(pairs => {
      const next = { ...this.counts() };
      pairs.forEach(([slug, n]) => { if (n >= 0) next[slug] = n; });
      this.counts.set(next);
    });
  }

  private readUrl(): void {
    const p = this.route.snapshot.queryParamMap;
    this.cat.set(p.get('category'));
    this.sub.set(p.get('sub'));
    const st = p.get('status') as StatusFilter | null;
    if (st && STATUSES.some(s => s.value === st)) this.status.set(st);
    this.q.set(p.get('q') ?? '');
    const so = p.get('sort') as SortKey | null;
    if (so && SORTS.some(s => s.value === so)) this.sort.set(so);
    if (p.get('view') === 'grid') this.view.set('grid');
    const pg = Number(p.get('page'));
    if (pg > 1) this.page.set(pg);
    const size = Number(p.get('size'));
    if ((PAGE_SIZES as readonly number[]).includes(size)) this.pageSize.set(size);
  }

  private writeUrl(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        category: this.cat() || null,
        sub: this.sub() || null,
        status: this.status() || null,
        q: this.q() || null,
        sort: this.sort() === 'newest' ? null : this.sort(),
        view: this.view() === 'grid' ? 'grid' : null,
        page: this.page() > 1 ? this.page() : null,
        size: this.pageSize() === 25 ? null : this.pageSize()
      }
    });
  }
}
