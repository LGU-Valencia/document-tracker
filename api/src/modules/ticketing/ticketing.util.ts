import { BadRequestException } from '@nestjs/common';

const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Random 5-character suffix so a reference number cannot be guessed from the sequence. */
export function refSuffix(): string {
  let s = '';
  for (let i = 0; i < 5; i += 1) s += REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)];
  return s;
}

export function makeRef(prefix: 'SR' | 'BR', year: number, seq: number): string {
  return `${prefix}-${year}-${String(seq).padStart(4, '0')}-${refSuffix()}`;
}

/** Trimmed string or null when empty / not a string. */
export function str(value: unknown, max = 500): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (!v) return null;
  return v.slice(0, max);
}

export function requireStr(value: unknown, label: string, max = 500): string {
  const v = str(value, max);
  if (!v) throw new BadRequestException(`${label} is required.`);
  return v;
}

export function bool(value: unknown): boolean {
  return value === true || value === 'true';
}

/** "YYYY-MM-DD" -> Date (UTC midnight) or null. */
export function dateOnly(value: unknown): Date | null {
  const v = str(value, 10);
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

export function isoDate(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function todayUtc(): Date {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const EQUIPMENT_KEYS = [
  'systemUnit', 'monitor', 'laptop', 'allInOne', 'printer', 'projector', 'accessories', 'other',
] as const;
export const DEFAULT_CATEGORIES = ['Hardware', 'Software', 'Web'];
