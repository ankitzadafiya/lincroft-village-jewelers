import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SITE_MEDIA_BY_KEY } from '../catalog/site-media';
import { SiteMediaOverride, SiteMediaWrite } from '../models';

/**
 * Storefront photos/videos that the owner can replace from Admin → Site images.
 * Every lookup falls back to the slot's built-in default, so the site keeps
 * working when nothing is uploaded or the backend does not support it yet.
 */
@Injectable({ providedIn: 'root' })
export class SiteMediaService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  private readonly overridesSignal = signal<Record<string, SiteMediaOverride>>({});
  readonly overrides = this.overridesSignal.asReadonly();
  readonly customCount = computed(() => Object.keys(this.overridesSignal()).length);

  /** Public list, loaded at startup. Never fails — errors mean "use defaults". */
  load(): Observable<void> {
    return this.http.get<SiteMediaOverride[]>(`${this.api}/site-media`).pipe(
      timeout(2500),
      tap(list => this.setAll(list ?? [])),
      map(() => undefined),
      catchError(() => of(undefined))
    );
  }

  /** URL to show for a slot: the custom upload, else the built-in default. */
  url(key: string): string {
    return this.overridesSignal()[key]?.url || SITE_MEDIA_BY_KEY[key]?.defaultUrl || '';
  }

  /** True when the owner uploaded something for this slot. */
  isCustom(key: string): boolean {
    return !!this.overridesSignal()[key]?.url;
  }

  // ── Admin ───────────────────────────────────────
  adminList(): Observable<SiteMediaOverride[]> {
    return this.http.get<SiteMediaOverride[]>(`${this.api}/admin/site-media`).pipe(
      tap(list => this.setAll(list ?? []))
    );
  }

  save(key: string, body: SiteMediaWrite): Observable<SiteMediaOverride> {
    return this.http.put<SiteMediaOverride>(`${this.api}/admin/site-media/${encodeURIComponent(key)}`, body).pipe(
      tap(saved => this.overridesSignal.update(all => ({ ...all, [key]: saved })))
    );
  }

  /** Back to the built-in default. */
  reset(key: string): Observable<unknown> {
    return this.http.delete(`${this.api}/admin/site-media/${encodeURIComponent(key)}`).pipe(
      tap(() => this.overridesSignal.update(all => {
        const next = { ...all };
        delete next[key];
        return next;
      }))
    );
  }

  private setAll(list: SiteMediaOverride[]): void {
    this.overridesSignal.set(Object.fromEntries(list.filter(o => o?.key && o.url).map(o => [o.key, o])));
  }
}
