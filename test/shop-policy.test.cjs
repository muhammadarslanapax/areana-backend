const assert = require('node:assert/strict');
const test = require('node:test');
const {
  approvalFreeUntil,
  checkoutReplay,
  clampSearch,
  compareAtError,
  cursorIsMalformed,
  nextOrderStatus,
  offsetMeta,
  payInstructionsError,
  planCheckout,
  preservedFreeUntil,
  publishBlockers,
  rememberCheckout,
  searchResetsPage,
  secondTakeFails,
  shopIsPublic,
  slugifyCategory,
  stockAfterCancel,
  stockAfterComplete,
  stockAfterTake,
  stockLimitMessage,
} = require('../src/shops/shop-policy');

const now = new Date('2026-06-01T12:00:00.000Z');

function shop(overrides) {
  return {
    ownerStatus: 'active',
    published: true,
    suspendedAt: null,
    freeUntil: new Date('2026-09-01T12:00:00.000Z'),
    paidUntil: null,
    ...overrides,
  };
}

test('shop is public only inside a free or paid window', () => {
  assert.equal(shopIsPublic(shop({}), now), true);
  assert.equal(shopIsPublic(shop({ freeUntil: now, paidUntil: null }), now), false);
  assert.equal(
    shopIsPublic(shop({ freeUntil: now, paidUntil: new Date('2026-12-01T00:00:00.000Z') }), now),
    true,
  );
  assert.equal(shopIsPublic(shop({ freeUntil: new Date('2026-01-01T00:00:00.000Z'), paidUntil: new Date('2026-02-01T00:00:00.000Z') }), now), false);
  assert.equal(shopIsPublic(shop({ published: false }), now), false);
  assert.equal(shopIsPublic(shop({ suspendedAt: now }), now), false);
  assert.equal(shopIsPublic(shop({ ownerStatus: 'pending' }), now), false);
});

test('approval free window depends on the toggle and is not rewritten later', () => {
  const free = approvalFreeUntil(now, 3, false);
  assert.ok(free > now);
  const none = approvalFreeUntil(now, 3, true);
  assert.equal(none.getTime(), now.getTime());
  const granted = new Date('2026-09-01T00:00:00.000Z');
  assert.equal(preservedFreeUntil(granted), granted);
});

test('publish checklist requires a pay method and a product', () => {
  const missing = publishBlockers({
    name: 'City Sports',
    city: 'Lahore',
    address: '1 Mall Road',
    phone: '03001234567',
    activePayMethods: 0,
    activeProducts: 2,
  });
  assert.deepEqual(missing, ['payMethod']);
  assert.deepEqual(
    publishBlockers({
      name: ' ',
      city: '',
      address: '',
      phone: '',
      activePayMethods: 0,
      activeProducts: 0,
    }),
    ['name', 'city', 'address', 'phone', 'payMethod', 'product'],
  );
});

test('pay instructions reject card numbers and accept a short JazzCash number', () => {
  assert.equal(payInstructionsError('JazzCash 03001234567'), null);
  assert.match(payInstructionsError('Card 4111111111111111'), /card/i);
  assert.match(payInstructionsError('4111 1111 1111 1111'), /card/i);
});

test('checkout uses the database price, splits by shop, and refuses oversell', () => {
  const planned = planCheckout([
    { productId: 'a', shopId: 's1', qty: 2, stock: 5, pricePkr: 100, active: true, shopPublic: true, clientPrice: 1 },
    { productId: 'b', shopId: 's2', qty: 1, stock: 1, pricePkr: 50, active: true, shopPublic: true },
  ]);
  assert.equal(planned.ok, true);
  if (!planned.ok) return;
  assert.equal(planned.groups.length, 2);
  assert.equal(planned.groups[0].subtotal, 200);
  assert.equal(planned.groups[0].lines[0].unitPrice, 100);
  const oversell = planCheckout([{ productId: 'a', shopId: 's1', qty: 2, stock: 1, pricePkr: 100, active: true, shopPublic: true }]);
  assert.equal(oversell.ok, false);
  if (oversell.ok === false) assert.equal(oversell.error, 'Only 1 left');
  assert.equal(stockLimitMessage(0), 'Out of stock');
  assert.equal(stockLimitMessage(3), 'Only 3 left');
  assert.equal(compareAtError(100, 90), 'Old price must be higher than the selling price');
  assert.equal(compareAtError(100, 140), null);
  assert.equal(slugifyCategory('Rackets'), 'rackets');
  assert.equal(secondTakeFails(1, 1), false);
  assert.equal(stockAfterTake(1, 1), 0);
  assert.equal(secondTakeFails(0, 1), true);
});

test('order status moves only along the allowed path and stock follows', () => {
  assert.equal(nextOrderStatus('placed', 'complete', 'shop'), null);
  assert.equal(nextOrderStatus('placed', 'confirm', 'shop'), 'confirmed');
  assert.equal(nextOrderStatus('placed', 'cancel', 'buyer'), 'cancelled');
  assert.equal(nextOrderStatus('confirmed', 'cancel', 'buyer'), null);
  assert.equal(nextOrderStatus('completed', 'cancel', 'shop'), null);
  assert.equal(stockAfterCancel('placed', 3, 2), 5);
  assert.equal(stockAfterComplete(3), 3);
  assert.equal(stockAfterCancel('completed', 3, 2), 3);
});

test('the same checkout key is remembered once', () => {
  const store = new Map();
  const first = rememberCheckout(store, 'key-1', ['o1']);
  const again = rememberCheckout(store, 'key-1', ['o2']);
  assert.deepEqual(again.orderIds, ['o1']);
  assert.equal(checkoutReplay(store, 'key-1'), first);
  assert.equal(checkoutReplay(store, 'missing'), null);
});

test('offset pages report hasMore and a bad cursor is rejected', () => {
  const page = offsetMeta(25, 1, 20);
  assert.equal(page.totalPages, 2);
  assert.equal(page.hasMore, true);
  const last = offsetMeta(25, 2, 20);
  assert.equal(last.hasMore, false);
  const empty = offsetMeta(0, 1, 20);
  assert.equal(empty.hasMore, false);
  assert.equal(empty.totalPages, 1);
  assert.equal(cursorIsMalformed('not-a-cursor'), true);
  assert.equal(cursorIsMalformed(null), false);
  assert.equal(searchResetsPage('ball', 'bat'), true);
  assert.equal(clampSearch('x'.repeat(200)).length, 80);
});
