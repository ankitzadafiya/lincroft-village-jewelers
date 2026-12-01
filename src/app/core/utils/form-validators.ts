import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Shared form validators for the storefront and admin (US store).
 * Every validator trims first, so "   " never counts as filled in.
 * Messages for each error key live in FieldErrorComponent.
 */

const text = (c: AbstractControl): string => String(c.value ?? '').trim();

// ── Phone (US / NANP) ────────────────────────────────────────────

/**
 * 10-digit US number (optional leading +1 / 1), or null if not valid.
 * Area code and exchange can't start with 0 or 1 (North American numbering rules).
 */
export function usPhoneDigits(value: unknown): string | null {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return null;
  return digits;
}

/** "(732) 555-0142" */
export function formatUsPhone(value: unknown): string {
  const d = usPhoneDigits(value);
  return d ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(value ?? '').trim();
}

/** "+17325550142" — for tel: links and storage. */
export function e164UsPhone(value: unknown): string {
  const d = usPhoneDigits(value);
  return d ? `+1${d}` : '';
}

function phoneCheck(value: string): ValidationErrors | null {
  if (!/^[+\d\s().-]+$/.test(value)) return { usPhone: true };
  return usPhoneDigits(value) ? null : { usPhone: true };
}

export function usPhone(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  if (!value) return { required: true };
  return phoneCheck(value);
}

export function optionalUsPhone(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  return value ? phoneCheck(value) : null;
}

/** WhatsApp needs a country code: US 10-digit numbers are accepted and get +1. */
export function whatsAppNumber(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  if (!value) return null;
  if (usPhoneDigits(value)) return null;
  const digits = value.replace(/\D/g, '');
  return /^[+\d\s().-]+$/.test(value) && digits.length >= 11 && digits.length <= 15 ? null : { whatsApp: true };
}

/** Digits only with country code, as wa.me links need ("17325550142"). */
export function whatsAppDigits(value: unknown): string {
  const us = usPhoneDigits(value);
  return us ? `1${us}` : String(value ?? '').replace(/\D/g, '');
}

// ── Text ─────────────────────────────────────────────────────────

/** Required, trimmed, with optional min / max length. */
export function requiredText(min = 1, max = 0): ValidatorFn {
  return control => {
    const value = text(control);
    if (!value) return { required: true };
    if (value.length < min) return { minlength: { requiredLength: min, actualLength: value.length } };
    if (max && value.length > max) return { maxlength: { requiredLength: max, actualLength: value.length } };
    return null;
  };
}

/** Optional, but if filled: trimmed max length. */
export function optionalText(max: number): ValidatorFn {
  return control => {
    const value = text(control);
    return value.length > max ? { maxlength: { requiredLength: max, actualLength: value.length } } : null;
  };
}

/** lowercase-words-with-hyphens; empty is fine (the server generates one). */
export function optionalSlug(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  if (!value) return null;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? null : { slug: true };
}

/** Product code: letters, numbers, dot, dash or underscore — no spaces (e.g. LVJ-RNG-001). */
export function skuFormat(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  if (!value) return null;
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value) ? null : { sku: true };
}

// ── Links ────────────────────────────────────────────────────────

function urlCheck(value: string, allowRelative: boolean): ValidationErrors | null {
  if (allowRelative && /^\/[^\s]*$/.test(value)) return null;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { url: true };
    return u.hostname.includes('.') ? null : { url: true };
  } catch {
    return { url: true };
  }
}

/** Optional web link (http/https). `allowRelative` also accepts site paths like /images/x.jpg. */
export function optionalUrl(allowRelative = false): ValidatorFn {
  return control => {
    const value = text(control);
    return value ? urlCheck(value, allowRelative) : null;
  };
}

export function requiredUrl(allowRelative = false): ValidatorFn {
  return control => {
    const value = text(control);
    return value ? urlCheck(value, allowRelative) : { required: true };
  };
}

// ── Address (US) ─────────────────────────────────────────────────

export const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA',
  'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR',
  'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'PR'
];

export function usZip(control: AbstractControl): ValidationErrors | null {
  const value = text(control);
  if (!value) return { required: true };
  return /^\d{5}(-\d{4})?$/.test(value) ? null : { zip: true };
}

export function usState(control: AbstractControl): ValidationErrors | null {
  const value = text(control).toUpperCase();
  if (!value) return { required: true };
  return US_STATES.includes(value) ? null : { usState: true };
}

// ── Numbers ──────────────────────────────────────────────────────

/** Whole number in [min, max] (sort order, rating…). Empty counts as missing. */
export function wholeNumber(min: number, max = Number.MAX_SAFE_INTEGER): ValidatorFn {
  return control => {
    const raw = control.value;
    if (raw === null || raw === undefined || raw === '') return { required: true };
    const n = Number(raw);
    if (!Number.isInteger(n)) return { wholeNumber: true };
    if (n < min) return { min: { min, actual: n } };
    if (n > max) return { max: { max, actual: n } };
    return null;
  };
}

/** Optional money amount ≥ 0 (null/empty allowed). */
export function optionalMoney(control: AbstractControl): ValidationErrors | null {
  const raw = control.value;
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (Number.isNaN(n)) return { number: true };
  return n < 0 ? { min: { min: 0, actual: n } } : null;
}
