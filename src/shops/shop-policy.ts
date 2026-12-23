/**
 * Shop rules shared by the API and the node tests. No database, no Nest.
 * Visibility, publish, pay-method text, stock, and order status all live here.
 */

export const QTY_MIN = 1;
export const QTY_MAX = 99;
export const INSTRUCTIONS_MAX = 500;
export const SEARCH_MAX = 80;
export const PAGE_MAX = 100;
export const PRODUCT_IMAGE_MAX = 12;
export const PRODUCT_VIDEO_MAX = 3;
export const BRAND_MAX = 80;
export const PRODUCT_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type ProductLevelName = (typeof PRODUCT_LEVELS)[number];

export const DEFAULT_PRODUCT_CATEGORIES = [
  { id: 'pcat_rackets', slug: 'rackets', name: 'Rackets', sortOrder: 1 },
  { id: 'pcat_shoes', slug: 'shoes', name: 'Shoes', sortOrder: 2 },
  { id: 'pcat_bags', slug: 'bags', name: 'Bags', sortOrder: 3 },
  { id: 'pcat_accessories', slug: 'accessories', name: 'Accessories', sortOrder: 4 },
  { id: 'pcat_balls', slug: 'balls', name: 'Balls', sortOrder: 5 },
] as const;

export type OwnerStatus = 'pending' | 'active' | 'suspended';
export type OrderStatus = 'placed' | 'confirmed' | 'ready' | 'completed' | 'cancelled';
export type OrderAction = 'confirm' | 'ready' | 'complete' | 'cancel';
export type OrderActor = 'buyer' | 'shop';

export interface ShopVisibilityInput {
  ownerStatus: OwnerStatus;
  published: boolean;
  suspendedAt: Date | string | null;
  freeUntil: Date | string | null;
  paidUntil: Date | string | null;
}

const CARD_RUN = /\d{13,19}/;

/** Same month arithmetic as common/date.util addMonths. */
export function addMonths(d: Date, months: number): Date {
  const day = d.getDate();
  const out = new Date(d);
  out.setDate(1);
  out.setMonth(out.getMonth() + months);
  const last = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate();
  out.setDate(Math.min(day, last));
  return out;
}

function asDate(value: Date | string | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Buyers can see the shop only when the owner is active, it is published, not suspended, and inside a free or paid window. */
export function shopIsPublic(shop: ShopVisibilityInput, now: Date): boolean {
  if (shop.ownerStatus !== 'active') return false;
  if (!shop.published) return false;
  if (shop.suspendedAt) return false;
  const freeUntil = asDate(shop.freeUntil);
  const paidUntil = asDate(shop.paidUntil);
  const inFree = freeUntil !== null && now < freeUntil;
  const inPaid = paidUntil !== null && now < paidUntil;
  return inFree || inPaid;
}

/**
 * Free window granted at approval. When the admin toggle is on, the
 * window ends at the approval instant (`now < freeUntil` is false).
 * A later toggle change must not call this again.
 */
export function approvalFreeUntil(now: Date, freeMonths: number, subscriptionRequired: boolean): Date {
  const months = subscriptionRequired ? 0 : Math.max(0, freeMonths);
  return addMonths(now, months);
}

/** Changing the toggle never rewrites a free window already stored. */
export function preservedFreeUntil(existing: Date | null): Date | null {
  return existing;
}

export interface PublishInput {
  name: string;
  city: string;
  address: string;
  phone: string;
  activePayMethods: number;
  activeProducts: number;
}

export function publishBlockers(input: PublishInput): string[] {
  const missing: string[] = [];
  if (!input.name.trim()) missing.push('name');
  if (!input.city.trim()) missing.push('city');
  if (!input.address.trim()) missing.push('address');
  if (!input.phone.trim()) missing.push('phone');
  if (input.activePayMethods < 1) missing.push('payMethod');
  if (input.activeProducts < 1) missing.push('product');
  return missing;
}

/** Null when the text is safe to store. Rejects card-length digit runs. */
export function payInstructionsError(text: string): string | null {
  const value = text.trim();
  if (value.length > INSTRUCTIONS_MAX) return 'Payment instructions are too long';
  const digits = value.replace(/\D/g, '');
  if (CARD_RUN.test(digits)) return 'Do not store card numbers. Describe how the buyer pays you.';
  return null;
}

export function clampQty(qty: number): number | null {
  if (!Number.isInteger(qty) || qty < QTY_MIN || qty > QTY_MAX) return null;
  return qty;
}

export function stockAfterTake(stock: number, qty: number): number | null {
  if (qty < 1 || stock < qty) return null;
  return stock - qty;
}

/** Two buyers taking the last unit: the second take fails. */
export function secondTakeFails(stock: number, qty: number): boolean {
  return stockAfterTake(stock, qty) === null;
}

export function stockAfterCancel(status: OrderStatus, stock: number, qty: number): number {
  if (status !== 'placed' && status !== 'confirmed' && status !== 'ready') return stock;
  return stock + qty;
}

export function stockAfterComplete(stock: number): number {
  return stock;
}

const SHOP_NEXT: Record<OrderStatus, Partial<Record<OrderAction, OrderStatus>>> = {
  placed: { confirm: 'confirmed', cancel: 'cancelled' },
  confirmed: { ready: 'ready', cancel: 'cancelled' },
  ready: { complete: 'completed', cancel: 'cancelled' },
  completed: {},
  cancelled: {},
};

/** Null when the actor cannot make that move. Buyers may only cancel a placed order. */
export function nextOrderStatus(
  from: OrderStatus,
  action: OrderAction,
  actor: OrderActor,
): OrderStatus | null {
  if (actor === 'buyer') {
    return from === 'placed' && action === 'cancel' ? 'cancelled' : null;
  }
  return SHOP_NEXT[from][action] ?? null;
}

export interface CheckoutLine {
  productId: string;
  shopId: string;
  qty: number;
  stock: number;
  pricePkr: number;
  active: boolean;
  shopPublic: boolean;
  /** Price the client claimed. Ignored. */
  clientPrice?: number;
}

export interface CheckoutGroup {
  shopId: string;
  lines: Array<{ productId: string; qty: number; unitPrice: number; stockAfter: number }>;
  subtotal: number;
}

export function planCheckout(lines: CheckoutLine[]): { ok: true; groups: CheckoutGroup[] } | { ok: false; error: string } {
  if (lines.length === 0) return { ok: false, error: 'Cart is empty' };
  const byShop = new Map<string, CheckoutGroup>();
  const seen = new Set<string>();
  for (const line of lines) {
    if (seen.has(line.productId)) return { ok: false, error: 'Duplicate product' };
    seen.add(line.productId);
    if (!line.active || !line.shopPublic) return { ok: false, error: 'A product is no longer available' };
    const qty = clampQty(line.qty);
    if (qty === null) return { ok: false, error: 'Quantity is out of range' };
    const stockAfter = stockAfterTake(line.stock, qty);
    if (stockAfter === null) return { ok: false, error: stockLimitMessage(line.stock) };
    const group = byShop.get(line.shopId) ?? { shopId: line.shopId, lines: [], subtotal: 0 };
    group.lines.push({ productId: line.productId, qty, unitPrice: line.pricePkr, stockAfter });
    group.subtotal += line.pricePkr * qty;
    byShop.set(line.shopId, group);
  }
  return { ok: true, groups: [...byShop.values()] };
}

export interface StoredCheckout {
  key: string;
  orderIds: string[];
}

/** Same key returns the first result and must not take stock again. */
export function checkoutReplay(store: Map<string, StoredCheckout>, key: string): StoredCheckout | null {
  return store.get(key) ?? null;
}

export function rememberCheckout(store: Map<string, StoredCheckout>, key: string, orderIds: string[]): StoredCheckout {
  const existing = store.get(key);
  if (existing) return existing;
  const row = { key, orderIds };
  store.set(key, row);
  return row;
}

export function offsetMeta(total: number, page: number, limit: number): {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
} {
  const safeLimit = Math.min(PAGE_MAX, Math.max(1, limit));
  const safePage = Math.max(1, page);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  return {
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
    hasMore: safePage < totalPages && total > 0,
  };
}

/** True when a cursor string cannot be used. Empty means the first page. */
export function cursorIsMalformed(cursor: string | undefined | null): boolean {
  if (!cursor) return false;
  const [iso, id] = cursor.split('|');
  if (!id || !iso) return true;
  return Number.isNaN(new Date(iso).getTime());
}

export function searchResetsPage(previousQuery: string, nextQuery: string): boolean {
  return previousQuery.trim() !== nextQuery.trim();
}

export function clampSearch(q: string | undefined): string {
  return (q ?? '').trim().slice(0, SEARCH_MAX);
}

export function stockLimitMessage(stock: number): string {
  if (!Number.isInteger(stock) || stock < 1) return 'Out of stock';
  return `Only ${stock} left`;
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isCategorySlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

/** Escape LIKE wildcards so a search for "50%" cannot match every row. */
export function likeSafe(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function cleanBrand(value: string | undefined | null): string {
  return (value ?? '').trim().slice(0, BRAND_MAX);
}

export function cleanMediaList(urls: string[] | undefined, max: number): string[] {
  const out: string[] = [];
  for (const raw of urls ?? []) {
    const url = String(raw ?? '').trim();
    if (!url || out.includes(url)) continue;
    if (!(url.startsWith('/uploads/') || url.startsWith('https://') || url.startsWith('http://'))) continue;
    out.push(url);
    if (out.length >= max) break;
  }
  return out;
}

/** Null when the sale fields are valid. compareAt is the old, higher price. */
export function compareAtError(pricePkr: number, compareAtPkr: number | null | undefined): string | null {
  if (compareAtPkr === undefined || compareAtPkr === null) return null;
  if (!Number.isInteger(compareAtPkr) || compareAtPkr < 0) return 'Old price is invalid';
  if (compareAtPkr <= pricePkr) return 'Old price must be higher than the selling price';
  return null;
}

export function publicCompareAt(pricePkr: number, compareAtPkr: number | null | undefined): number | null {
  if (compareAtPkr == null || compareAtPkr <= pricePkr) return null;
  return compareAtPkr;
}
