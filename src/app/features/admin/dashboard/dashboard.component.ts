import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Category, DashboardStats, InquiryRecord, Product } from '../../../core/models';
import { AdminProductService } from '../../../core/services/admin-product.service';
import { AuthService } from '../../../core/services/auth.service';
import { CategoryService } from '../../../core/services/category.service';
import { InquiryService } from '../../../core/services/inquiry.service';
import { AppIconComponent } from '../../../shared/icons/lvj-icons';

interface CategoryBar {
  slug: string;
  name: string;
  count: number;
  pct: number;
}

/**
 * Admin home: greeting, the numbers that matter, products per category,
 * what needs attention, latest leads and recently updated products.
 * Each panel only loads when the signed-in staff member may see it.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, AppIconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private readonly admin = inject(AdminProductService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly inquiries = inject(InquiryService);
  readonly auth = inject(AuthService);

  readonly canProducts = this.auth.canAccess('products.manage');
  readonly canLeads = this.auth.canAccess('inquiries');
  readonly canImport = this.auth.canAccess('import');
  readonly canContent = this.auth.canAccess('content.manage');
  readonly canSettings = this.auth.canAccess('settings');

  readonly stats = signal<DashboardStats | null>(null);
  readonly statsFailed = signal(false);
  readonly bars = signal<CategoryBar[] | null>(null);
  readonly leads = signal<InquiryRecord[] | null>(null);
  readonly recent = signal<Product[] | null>(null);

  readonly firstName = computed(() => (this.auth.user()?.name || '').trim().split(/\s+/)[0] || 'there');
  readonly greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();
  readonly today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  readonly attention = computed(() => {
    const s = this.stats();
    return s ? s.missingImages + s.missingInformation : 0;
  });
  readonly newLeads = computed(() => (this.leads() ?? []).filter(l => l.status === 'new').length);
  readonly latestLeads = computed(() =>
    [...(this.leads() ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5));
  readonly livePct = computed(() => {
    const s = this.stats();
    return s && s.totalProducts ? Math.round((s.activeProducts / s.totalProducts) * 100) : 0;
  });

  ngOnInit(): void {
    this.admin.dashboard().subscribe({
      next: s => this.stats.set(s),
      error: () => this.statsFailed.set(true)
    });

    if (this.canProducts) {
      this.loadCategoryBars();
      this.admin.list({ sort: 'newest', page: 1, pageSize: 5 }).subscribe({
        next: r => this.recent.set(r.data ?? []),
        error: () => this.recent.set([])
      });
    }

    if (this.canLeads) {
      this.inquiries.adminList().subscribe({
        next: list => this.leads.set(list ?? []),
        error: () => this.leads.set([])
      });
    }
  }

  // ── helpers for the template ──
  initials(name: string): string {
    const parts = (name || '?').trim().split(/\s+/);
    return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
  }

  ago(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const mins = Math.floor((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  leadSummary(l: InquiryRecord): string {
    const n = l.items?.length ?? 0;
    if (n === 1) return l.items[0].name || '1 piece';
    if (n > 1) return `${n} pieces`;
    return l.message ? l.message.slice(0, 48) + (l.message.length > 48 ? '…' : '') : 'General question';
  }

  thumb(p: Product): string | null {
    const img = (p.images ?? []).find(m => m.type !== 'video') ?? (p as Product & { primaryImage?: { url: string; thumbnailUrl?: string } | null }).primaryImage;
    return img ? img.thumbnailUrl || img.url : null;
  }

  money(v: number | null | undefined): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v);
  }

  /** Products per top-level category (all statuses) — same counts as the Products sidebar. */
  private loadCategoryBars(): void {
    this.categoriesApi.adminList().subscribe({
      next: (cats: Category[]) => {
        const top = (cats ?? []).filter(c => !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
        if (!top.length) {
          this.bars.set([]);
          return;
        }
        forkJoin(top.map(c => this.admin.list({ category: c.slug, page: 1, pageSize: 1 }).pipe(
          map(r => ({ slug: c.slug, name: c.name, count: r.total ?? 0 })),
          catchError(() => of({ slug: c.slug, name: c.name, count: 0 }))
        ))).subscribe(list => {
          const max = Math.max(1, ...list.map(x => x.count));
          this.bars.set(list.map(x => ({ ...x, pct: Math.round((x.count / max) * 100) })));
        });
      },
      error: () => this.bars.set([])
    });
  }
}
