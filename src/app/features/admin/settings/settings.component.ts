import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AppConfiguration, StoreHours } from '../../../core/models';
import { ConfigurationService } from '../../../core/services/configuration.service';
import { ToastService } from '../../../core/services/toast.service';
import { emailAddress } from '../../../core/utils/auth-validation';
import {
  US_STATES,
  formatUsPhone,
  optionalText,
  optionalUrl,
  requiredText,
  usPhone,
  usPhoneDigits,
  usState,
  usZip,
  whatsAppDigits,
  whatsAppNumber
} from '../../../core/utils/form-validators';
import { FieldErrorComponent } from '../../../shared/components/field-error/field-error.component';
import { UsPhoneDirective } from '../../../shared/directives/us-phone.directive';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

@Component({
  selector: 'app-admin-settings',
  imports: [ReactiveFormsModule, FieldErrorComponent, UsPhoneDirective],
  template: `
    <div class="admin-page">
      <h1>Pricing & store</h1>
      <p class="muted">These details show in the header, footer, contact page, map link and Google search results.</p>

      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <!-- Pricing -->
        <section class="card">
          <h2>Pricing & storefront</h2>
          <label class="check"><input type="checkbox" formControlName="showPricesGlobally" /> Show prices globally</label>
          <label class="check"><input type="checkbox" formControlName="allowProductPriceOverride" /> Allow a product to show its price when global prices are hidden</label>
          <label class="check"><input type="checkbox" formControlName="showBrandFilter" /> Show brand filter on the storefront</label>
          <label class="check"><input type="checkbox" formControlName="darkModeEnabled" /> Enable dark mode on the storefront</label>
        </section>

        <!-- Contact -->
        <section class="card">
          <h2>Store contact</h2>
          <div class="form-grid">
            <div class="field full">
              <label for="cfg-name">Store name</label>
              <input id="cfg-name" formControlName="storeName" maxlength="80" />
              <app-field-error [control]="form.controls.storeName" label="Store name" />
            </div>
            <div class="field">
              <label for="cfg-phone">Store phone</label>
              <input id="cfg-phone" formControlName="phone" appUsPhone />
              <app-field-error [control]="form.controls.phone" label="Store phone" />
            </div>
            <div class="field">
              <label for="cfg-wa">WhatsApp number <span class="opt-tag">optional</span></label>
              <input id="cfg-wa" formControlName="whatsApp" type="tel" inputmode="tel" placeholder="Same as store phone if empty" maxlength="20" />
              <app-field-error [control]="form.controls.whatsApp" label="WhatsApp number" />
            </div>
            <div class="field full">
              <label for="cfg-email">Store email</label>
              <input id="cfg-email" formControlName="email" type="email" inputmode="email" maxlength="254" />
              <app-field-error [control]="form.controls.email" label="Store email" />
            </div>
          </div>
        </section>

        <!-- Address -->
        <section class="card">
          <h2>Address</h2>
          <div class="form-grid">
            <div class="field full">
              <label for="cfg-street">Street address</label>
              <input id="cfg-street" formControlName="addressLine" maxlength="120" autocomplete="street-address" />
              <app-field-error [control]="form.controls.addressLine" label="Street address" />
            </div>
            <div class="field">
              <label for="cfg-city">City</label>
              <input id="cfg-city" formControlName="city" maxlength="60" autocomplete="address-level2" />
              <app-field-error [control]="form.controls.city" label="City" />
            </div>
            <div class="half-row">
              <div class="field">
                <label for="cfg-state">State</label>
                <select id="cfg-state" formControlName="region">
                  @for (s of states; track s) { <option [value]="s">{{ s }}</option> }
                </select>
                <app-field-error [control]="form.controls.region" label="State" />
              </div>
              <div class="field">
                <label for="cfg-zip">ZIP code</label>
                <input id="cfg-zip" formControlName="postalCode" inputmode="numeric" maxlength="10" autocomplete="postal-code" placeholder="07738" />
                <app-field-error [control]="form.controls.postalCode" label="ZIP code" />
              </div>
            </div>
            <div class="field full">
              <label for="cfg-maps">Google Maps link <span class="opt-tag">optional</span></label>
              <input id="cfg-maps" formControlName="mapsUrl" inputmode="url" placeholder="https://maps.app.goo.gl/…" />
              <app-field-error [control]="form.controls.mapsUrl" label="Google Maps link" />
            </div>
          </div>
        </section>

        <!-- Social -->
        <section class="card">
          <h2>Social media</h2>
          <div class="form-grid">
            <div class="field">
              <label for="cfg-ig">Instagram <span class="opt-tag">optional</span></label>
              <input id="cfg-ig" formControlName="instagramUrl" inputmode="url" placeholder="https://instagram.com/yourstore" />
              <app-field-error [control]="form.controls.instagramUrl" label="Instagram link" />
            </div>
            <div class="field">
              <label for="cfg-fb">Facebook <span class="opt-tag">optional</span></label>
              <input id="cfg-fb" formControlName="facebookUrl" inputmode="url" placeholder="https://facebook.com/yourstore" />
              <app-field-error [control]="form.controls.facebookUrl" label="Facebook link" />
            </div>
          </div>
        </section>

        <!-- Hours -->
        <section class="card">
          <h2>Store hours</h2>
          <div class="hours" formArrayName="hours">
            @for (row of hours.controls; track $index; let i = $index) {
              <div class="hours-row" [formGroupName]="i">
                <span class="day">{{ row.controls.day.value }}</span>
                <label class="check closed"><input type="checkbox" formControlName="closed" /> Closed</label>
                <div class="field">
                  <input formControlName="hours" maxlength="40" placeholder="10:00 am - 6:00 pm" [attr.aria-label]="row.controls.day.value + ' hours'" />
                  <app-field-error [control]="row.controls.hours" [label]="row.controls.day.value + ' hours'" />
                </div>
              </div>
            }
          </div>
        </section>

        <div class="form-actions">
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save settings' }}</button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    form { display: grid; gap: 1rem; max-width: 760px; }
    .card { display: grid; gap: 0.7rem; padding: 1.1rem 1.15rem 1.25rem; border-radius: 14px; background: var(--lvj-panel); border: 1px solid var(--lvj-line); }
    .card h2 { margin: 0 0 0.2rem; font-family: var(--font-body); font-size: 1rem; font-weight: 600; color: var(--lvj-ink); }
    .half-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.7rem; align-items: start; }
    .hours { display: grid; gap: 0.5rem; }
    .hours-row { display: grid; grid-template-columns: 110px 110px minmax(0, 1fr); gap: 0.7rem; align-items: start; }
    .hours-row .day { padding-top: 0.85rem; font-weight: 600; color: var(--lvj-ink); }
    .hours-row .closed { margin-top: 0.4rem; }
    @media (max-width: 640px) {
      .hours-row { grid-template-columns: 1fr 1fr; }
      .hours-row .field { grid-column: 1 / -1; }
    }
  `]
})
export class AdminSettingsComponent implements OnInit {
  private readonly config = inject(ConfigurationService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly states = US_STATES;
  readonly saving = signal(false);
  private loaded = false;

  readonly form = this.fb.nonNullable.group({
    showPricesGlobally: [true],
    allowProductPriceOverride: [true],
    showBrandFilter: [false],
    darkModeEnabled: [false],
    storeName: ['', [requiredText(2, 80)]],
    phone: ['', [usPhone]],
    whatsApp: ['', [whatsAppNumber]],
    email: ['', [emailAddress]],
    addressLine: ['', [requiredText(3, 120)]],
    city: ['', [requiredText(2, 60)]],
    region: ['NJ', [usState]],
    postalCode: ['', [usZip]],
    mapsUrl: ['', [optionalUrl()]],
    instagramUrl: ['', [optionalUrl()]],
    facebookUrl: ['', [optionalUrl()]],
    hours: this.fb.array(DAYS.map(day => this.hourRow({ day, hours: '', closed: false })))
  });

  get hours(): FormArray<ReturnType<AdminSettingsComponent['hourRow']>> {
    return this.form.controls.hours;
  }

  constructor() {
    // Configuration may arrive after the page opens (slow API) — fill the form once it does.
    effect(() => {
      const cfg = this.config.config();
      if (cfg && !this.loaded) {
        this.loaded = true;
        this.patch(cfg);
      }
    });
  }

  ngOnInit(): void {
    const cfg = this.config.config();
    if (cfg && !this.loaded) {
      this.loaded = true;
      this.patch(cfg);
    }
  }

  /** One day of store hours; hours are required unless the day is marked closed. */
  private hourRow(h: StoreHours) {
    const group = this.fb.nonNullable.group({
      day: [h.day],
      closed: [h.closed],
      hours: [h.hours, [optionalText(40)]]
    });
    const sync = () => {
      const ctrl = group.controls.hours;
      if (group.controls.closed.value) {
        ctrl.setValidators([optionalText(40)]);
        ctrl.disable({ emitEvent: false });
      } else {
        ctrl.setValidators([requiredText(3, 40)]);
        ctrl.enable({ emitEvent: false });
      }
      ctrl.updateValueAndValidity({ emitEvent: false });
    };
    group.controls.closed.valueChanges.subscribe(sync);
    sync();
    return group;
  }

  private patch(cfg: AppConfiguration): void {
    const byDay = new Map((cfg.hours ?? []).map(h => [h.day.toLowerCase(), h]));
    this.form.patchValue({
      showPricesGlobally: cfg.showPricesGlobally,
      allowProductPriceOverride: cfg.allowProductPriceOverride,
      showBrandFilter: cfg.showBrandFilter === true,
      darkModeEnabled: cfg.darkModeEnabled === true,
      storeName: cfg.storeName ?? '',
      phone: formatUsPhone(cfg.phone || cfg.phoneDisplay || ''),
      whatsApp: cfg.whatsApp && cfg.whatsApp !== cfg.phone ? formatUsPhone(cfg.whatsApp) : '',
      email: cfg.email ?? '',
      addressLine: cfg.addressLine ?? '',
      city: cfg.city ?? '',
      region: (cfg.region ?? 'NJ').toUpperCase(),
      postalCode: cfg.postalCode ?? '',
      mapsUrl: cfg.mapsUrl ?? '',
      instagramUrl: cfg.instagramUrl ?? '',
      facebookUrl: cfg.facebookUrl ?? ''
    });
    this.hours.controls.forEach(row => {
      const h = byDay.get(row.controls.day.value.toLowerCase());
      if (h) row.patchValue({ closed: !!h.closed || /closed/i.test(h.hours ?? ''), hours: /closed/i.test(h.hours ?? '') ? '' : h.hours ?? '' });
    });
    this.form.markAsPristine();
  }

  save(): void {
    const current = this.config.config();
    if (!current) {
      this.toast.error('Settings have not loaded yet. Please try again in a moment.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please check the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    const phoneDigits = usPhoneDigits(v.phone) ?? '';
    const payload: AppConfiguration = {
      ...current,
      showPricesGlobally: v.showPricesGlobally,
      allowProductPriceOverride: v.allowProductPriceOverride,
      showBrandFilter: v.showBrandFilter,
      darkModeEnabled: v.darkModeEnabled,
      storeName: v.storeName.trim(),
      // same storage format the backend already uses: "1" + 10 digits
      phone: `1${phoneDigits}`,
      phoneDisplay: formatUsPhone(phoneDigits),
      whatsApp: v.whatsApp.trim() ? whatsAppDigits(v.whatsApp) : `1${phoneDigits}`,
      email: v.email.trim().toLowerCase(),
      addressLine: v.addressLine.trim(),
      city: v.city.trim(),
      region: v.region.trim().toUpperCase(),
      postalCode: v.postalCode.trim(),
      mapsUrl: v.mapsUrl.trim() || undefined,
      instagramUrl: v.instagramUrl.trim() || undefined,
      facebookUrl: v.facebookUrl.trim() || undefined,
      hours: v.hours.map(h => ({ day: h.day, closed: h.closed, hours: h.closed ? 'Closed' : (h.hours ?? '').trim() }))
    };
    this.saving.set(true);
    this.config.update(payload).subscribe({
      next: saved => {
        this.saving.set(false);
        this.patch(saved);
        this.toast.success('Store details updated on the website.', 'Settings saved');
      },
      error: err => {
        this.saving.set(false);
        this.toast.error(err.error?.message || 'Unable to save settings.');
      }
    });
  }
}
