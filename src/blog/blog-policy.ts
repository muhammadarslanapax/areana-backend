/** Rules for slugs, HTML, and publishing player blog posts. */

export const TITLE_MAX = 160;
export const SLUG_MAX = 80;
export const EXCERPT_MAX = 320;
export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 180;
export const CONTENT_MAX = 200_000;
export const PUBLISH_TEXT_MIN = 40;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'img',
  'figure',
  'figcaption',
  'hr',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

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

export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerptFrom(html: string, fallback = ''): string {
  const text = plainText(html) || fallback.trim();
  if (text.length <= EXCERPT_MAX) return text;
  return `${text.slice(0, EXCERPT_MAX - 1).trimEnd()}…`;
}

function safeUrl(raw: string, kind: 'href' | 'src'): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    if (kind === 'href' && (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:')) {
      return url.toString();
    }
    if (kind === 'src' && (url.protocol === 'http:' || url.protocol === 'https:')) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function readAttr(attrs: string, name: string): string {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return (match?.[2] ?? match?.[3] ?? match?.[4] ?? '').trim();
}

/** Allow a small HTML subset. Scripts, handlers, and unsafe URLs are dropped. */
export function sanitizeHtml(input: string): string {
  const stripped = (input ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|link|meta)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|link|meta)[^>]*>/gi, '');

  return stripped.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const closing = full.startsWith('</');
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (closing) return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    if (tag === 'br' || tag === 'hr') return `<${tag}>`;
    if (tag === 'a') {
      const href = safeUrl(readAttr(rawAttrs, 'href'), 'href');
      if (!href) return '<a>';
      const external = href.startsWith('http');
      return `<a href="${escapeAttr(href)}"${external ? ' rel="noopener noreferrer" target="_blank"' : ''}>`;
    }
    if (tag === 'img') {
      const src = safeUrl(readAttr(rawAttrs, 'src'), 'src');
      if (!src) return '';
      const alt = readAttr(rawAttrs, 'alt').slice(0, 180);
      return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}">`;
    }
    return `<${tag}>`;
  });
}

export function publishBlockers(input: { title: string; slug: string; contentHtml: string }): string[] {
  const blockers: string[] = [];
  if (input.title.trim().length < 3) blockers.push('Add a title.');
  if (!isSlug(input.slug)) blockers.push('Use a short URL slug with letters, numbers, and hyphens.');
  if (plainText(input.contentHtml).length < PUBLISH_TEXT_MIN) {
    blockers.push('Write at least a short article before publishing.');
  }
  return blockers;
}
