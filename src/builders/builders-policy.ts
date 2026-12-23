/** Rules for builder slugs, media URLs, contact fields, and publishing. */

export const NAME_MAX = 120;
export const SLUG_MAX = 80;
export const TAGLINE_MAX = 180;
export const ABOUT_MAX = 8000;
export const SUMMARY_MAX = 280;
export const DESCRIPTION_MAX = 8000;
export const CITY_MAX = 80;
export const ADDRESS_MAX = 240;
export const PHONE_MAX = 32;
export const EMAIL_MAX = 120;
export const URL_MAX = 500;
export const SERVICE_MAX = 60;
export const SERVICES_MAX = 20;
export const GALLERY_MAX = 12;
export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 180;
export const CLIENT_MAX = 120;
export const ABOUT_PUBLISH_MIN = 40;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PHONE_RE = /^[+0-9][0-9\s().-]{6,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DEFAULT_BUILDER_TYPES = [
  { slug: 'construction-company', name: 'Construction company', sortOrder: 0 },
  { slug: 'arena-building-company', name: 'Arena building company', sortOrder: 1 },
  { slug: 'turf-and-court-contractor', name: 'Turf and court contractor', sortOrder: 2 },
  { slug: 'floodlights-and-electrical', name: 'Floodlights and electrical', sortOrder: 3 },
  { slug: 'sports-equipment', name: 'Sports equipment', sortOrder: 4 },
  { slug: 'other', name: 'Other', sortOrder: 5 },
] as const;

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '');
}

export function isSlug(value: string): boolean {
  return value.length >= 2 && value.length <= SLUG_MAX && SLUG_RE.test(value);
}

export function likeSafe(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function cleanText(value: string | null | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function cleanOptional(value: string | null | undefined, max: number): string | null {
  const text = cleanText(value, max);
  return text ? text : null;
}

export function cleanMediaUrl(url: string | null | undefined): string | null {
  const value = (url ?? '').trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value.slice(0, URL_MAX);
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString().slice(0, URL_MAX);
  } catch {
    /* fall through */
  }
  throw new Error('Image must be an uploaded file or an https URL');
}

export function cleanGallery(urls: string[] | null | undefined): string[] {
  const out: string[] = [];
  for (const raw of urls ?? []) {
    const url = cleanMediaUrl(raw);
    if (url && !out.includes(url)) out.push(url);
    if (out.length >= GALLERY_MAX) break;
  }
  return out;
}

export function cleanServices(values: string[] | null | undefined): string[] {
  const out: string[] = [];
  for (const raw of values ?? []) {
    const value = cleanText(raw, SERVICE_MAX);
    if (value && !out.some((item) => item.toLowerCase() === value.toLowerCase())) out.push(value);
    if (out.length >= SERVICES_MAX) break;
  }
  return out;
}

export function cleanPhone(value: string | null | undefined): string | null {
  const text = cleanOptional(value, PHONE_MAX);
  if (!text) return null;
  if (!PHONE_RE.test(text)) throw new Error('Enter a valid phone number');
  return text;
}

export function cleanEmail(value: string | null | undefined): string | null {
  const text = cleanOptional(value, EMAIL_MAX);
  if (!text) return null;
  if (!EMAIL_RE.test(text)) throw new Error('Enter a valid email address');
  return text.toLowerCase();
}

export function cleanWebsite(value: string | null | undefined): string | null {
  const text = cleanOptional(value, URL_MAX);
  if (!text) return null;
  const withProtocol = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    /* fall through */
  }
  throw new Error('Enter a valid website URL');
}

export function companyPublishBlockers(input: {
  name: string;
  slug: string;
  typeId: string;
  city: string;
  about: string;
}): string[] {
  const blockers: string[] = [];
  if (input.name.trim().length < 2) blockers.push('Add a company name.');
  if (!isSlug(input.slug)) blockers.push('Use a short URL slug with letters, numbers, and hyphens.');
  if (!input.typeId.trim()) blockers.push('Choose a company type.');
  if (input.city.trim().length < 2) blockers.push('Add a city.');
  if (input.about.trim().length < ABOUT_PUBLISH_MIN) {
    blockers.push('Write a short about section before publishing.');
  }
  return blockers;
}

export function projectPublishBlockers(input: { title: string; slug: string; coverUrl: string | null }): string[] {
  const blockers: string[] = [];
  if (input.title.trim().length < 2) blockers.push('Add a project title.');
  if (!isSlug(input.slug)) blockers.push('Use a short URL slug with letters, numbers, and hyphens.');
  if (!input.coverUrl) blockers.push('Add a project cover image before publishing.');
  return blockers;
}
