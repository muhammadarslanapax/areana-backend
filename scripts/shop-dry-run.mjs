/**
 * Local-only walk of the shop marketplace.
 * Expects the API on http://127.0.0.1:3000 and Mailpit on http://127.0.0.1:8025.
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment. Does not print them.
 */
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const API = process.env.SHOP_DRY_RUN_API ?? 'http://127.0.0.1:3000/api';
const MAILPIT = process.env.SHOP_DRY_RUN_MAILPIT ?? 'http://127.0.0.1:8025';
const stamp = Date.now().toString(36);
const password = `Shop-${stamp}-Pass`;

function fail(message, body) {
  let detail = '';
  if (body) {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    detail = ` ${text.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[token]')}`;
  }
  throw new Error(`${message}${detail}`);
}

async function api(path, { method = 'GET', token, body, idempotency } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (idempotency) headers['idempotency-key'] = idempotency;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, data };
}

async function must(result, status, label) {
  const allowed = Array.isArray(status) ? status : [status];
  if (!allowed.includes(result.status)) {
    fail(`${label} expected ${allowed.join(' or ')}, got ${result.status}`, result.data);
  }
  return result.data;
}

async function mailFor(email, subjectIncludes) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/messages`);
    if (res.ok) {
      const page = await res.json();
      const hit = (page.messages ?? []).find((message) => {
        const to = (message.To ?? []).some((row) => (row.Address ?? '').toLowerCase() === email.toLowerCase());
        const subject = message.Subject ?? '';
        return to && subject.includes(subjectIncludes);
      });
      if (hit) {
        const full = await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`);
        if (full.ok) return full.json();
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  fail(`No Mailpit message for ${email} containing "${subjectIncludes}"`);
}

async function playerToken(email) {
  const sent = await api('/auth/request-otp', { method: 'POST', body: { email } });
  if (sent.status !== 200 && sent.status !== 201) fail('request otp', sent.data);
  const mail = await mailFor(email, 'sign-in code');
  const code = `${mail.Text ?? ''}\n${mail.HTML ?? ''}`.match(/\b(\d{6})\b/)?.[1];
  if (!code) fail('OTP email had no 6-digit code');
  const verified = await must(
    await api('/auth/verify-otp', { method: 'POST', body: { email, code, name: 'Shop Buyer' } }),
    [200, 201],
    'verify otp',
  );
  return verified.data?.accessToken ?? verified.accessToken;
}

async function registerShop(label) {
  const email = `shop-${label}-${stamp}@dry-run.local`;
  const created = await must(
    await api('/auth/shop/register', {
      method: 'POST',
      body: {
        email,
        password,
        name: `Owner ${label}`,
        shopName: `Dry Run Shop ${label} ${stamp}`,
        phone: '03001234567',
        city: 'Lahore',
      },
    }),
    201,
    `register ${label}`,
  );
  const pending = await api('/auth/staff/login', { method: 'POST', body: { email, password } });
  if (pending.status !== 403) fail('pending login should be rejected', pending.data);
  return { email, userId: created.userId, shopName: `Dry Run Shop ${label} ${stamp}` };
}

async function setupCatalog(token, name) {
  const early = await api('/shop/me/publish', { method: 'POST', token });
  if (early.status !== 400) fail('publish before checklist should fail', early.data);
  await must(
    await api('/shop/me', {
      method: 'PATCH',
      token,
      body: {
        name,
        description: 'Local dry run shop',
        phone: '03001234567',
        address: '12 Mall Road',
        city: 'Lahore',
      },
    }),
    200,
    'update shop',
  );
  await must(
    await api('/shop/categories', { method: 'POST', token, body: { name: 'Balls' } }),
    201,
    'category',
  );
  const method = await must(
    await api('/shop/pay-methods', {
      method: 'POST',
      token,
      body: { type: 'cod', label: 'Cash on pickup', instructions: 'Pay at the counter' },
    }),
    201,
    'pay method',
  );
  const first = await must(
    await api('/shop/products', {
      method: 'POST',
      token,
      body: { name: 'Match ball', pricePkr: 2500, stock: 5 },
    }),
    201,
    'product',
  );
  await must(
    await api('/shop/products', {
      method: 'POST',
      token,
      body: { name: 'Pump', pricePkr: 800, stock: 4 },
    }),
    201,
    'second product',
  );
  await must(await api('/shop/me/publish', { method: 'POST', token }), 201, 'publish');
  return { payMethodId: method.id, productId: first.id };
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) fail('ADMIN_EMAIL and ADMIN_PASSWORD are required');

  const adminLogin = await must(
    await api('/auth/staff/login', { method: 'POST', body: { email: adminEmail, password: adminPassword } }),
    [200, 201],
    'admin login',
  );
  const admin = adminLogin.accessToken;

  const first = await registerShop('a');
  await must(
    await api(`/admin/users/${first.userId}/status`, {
      method: 'PATCH',
      token: admin,
      idempotency: randomUUID(),
      body: { status: 'active' },
    }),
    200,
    'approve first shop',
  );
  const approval = await mailFor(first.email, 'shop is approved');
  if (!String(approval.Subject).includes('approved')) fail('approval subject missing');

  const ownerLogin = await must(
    await api('/auth/staff/login', { method: 'POST', body: { email: first.email, password } }),
    [200, 201],
    'owner login',
  );
  const catalog = await setupCatalog(ownerLogin.accessToken, first.shopName);

  const hidden = await api(`/shops?q=${encodeURIComponent(stamp)}&limit=1`);
  await must(hidden, 200, 'search before second shop');

  const second = await registerShop('b');
  await must(
    await api(`/admin/users/${second.userId}/status`, {
      method: 'PATCH',
      token: admin,
      idempotency: randomUUID(),
      body: { status: 'active' },
    }),
    200,
    'approve second shop',
  );
  const secondLogin = await must(
    await api('/auth/staff/login', { method: 'POST', body: { email: second.email, password } }),
    [200, 201],
    'second owner login',
  );
  await setupCatalog(secondLogin.accessToken, second.shopName);

  const page1 = await must(await api(`/shops?q=${encodeURIComponent(stamp)}&limit=1&page=1`), 200, 'shop page 1');
  const page2 = await must(await api(`/shops?q=${encodeURIComponent(stamp)}&limit=1&page=2`), 200, 'shop page 2');
  if (!page1.hasMore || page2.items?.length !== 1) fail('shop pagination did not return a second page', { page1, page2 });

  const shopId = page1.items[0].id;
  const products1 = await must(await api(`/shops/${shopId}/products?limit=1&page=1`), 200, 'product page 1');
  const products2 = await must(await api(`/shops/${shopId}/products?limit=1&page=2`), 200, 'product page 2');
  if (!products1.hasMore || products2.items?.length !== 1) fail('product pagination failed', { products1, products2 });

  const buyerEmail = `buyer-${stamp}@dry-run.local`;
  const buyer = await playerToken(buyerEmail);
  await must(
    await api('/cart/items', { method: 'POST', token: buyer, body: { productId: catalog.productId, qty: 1 } }),
    201,
    'add to cart',
  );
  const pickup = await must(
    await api('/orders', {
      method: 'POST',
      token: buyer,
      idempotency: randomUUID(),
      body: { fulfillment: 'pickup', shops: [{ shopId, payMethodId: catalog.payMethodId }] },
    }),
    201,
    'pickup order',
  );
  const pickupOrder = pickup.orders?.[0];
  if (!pickupOrder?.payMethodInstructions) fail('pickup order missing pay instructions', pickup);
  await must(await api(`/orders/${pickupOrder.id}/cancel`, { method: 'POST', token: buyer }), 201, 'cancel pickup');
  const afterCancel = await must(await api(`/products/${catalog.productId}`), 200, 'product after cancel');
  if (afterCancel.stock !== 5) fail(`stock after cancel was ${afterCancel.stock}, expected 5`);

  await must(
    await api('/cart/items', { method: 'POST', token: buyer, body: { productId: catalog.productId, qty: 1 } }),
    201,
    'add again',
  );
  const delivery = await must(
    await api('/orders', {
      method: 'POST',
      token: buyer,
      idempotency: randomUUID(),
      body: {
        fulfillment: 'delivery',
        deliveryName: 'Buyer',
        deliveryPhone: '03007654321',
        deliveryAddress: '44 Canal Road',
        deliveryCity: 'Lahore',
        shops: [{ shopId, payMethodId: catalog.payMethodId }],
      },
    }),
    201,
    'delivery order',
  );
  if (delivery.orders?.[0]?.fulfillment !== 'delivery') fail('delivery fulfillment missing', delivery);

  await must(
    await api('/admin/settings', {
      method: 'PATCH',
      token: admin,
      body: { settings: { shopSubscriptionRequired: 'true' } },
    }),
    200,
    'require subscription',
  );
  const third = await registerShop('c');
  await must(
    await api(`/admin/users/${third.userId}/status`, {
      method: 'PATCH',
      token: admin,
      idempotency: randomUUID(),
      body: { status: 'active' },
    }),
    200,
    'approve paid-required shop',
  );
  const thirdLogin = await must(
    await api('/auth/staff/login', { method: 'POST', body: { email: third.email, password } }),
    [200, 201],
    'third owner login',
  );
  const thirdCatalog = await setupCatalog(thirdLogin.accessToken, third.shopName);
  const me = await must(await api('/shop/me', { token: thirdLogin.accessToken }), 200, 'third shop me');
  const hiddenDetail = await api(`/shops/${me.id}`);
  if (hiddenDetail.status !== 404) fail('unpaid shop should be hidden', hiddenDetail.data);
  await must(
    await api(`/admin/shops/${me.id}/billing/mark-paid`, {
      method: 'POST',
      token: admin,
      idempotency: randomUUID(),
      body: { method: 'bank', note: 'dry run' },
    }),
    201,
    'mark paid',
  );
  await must(await api(`/shops/${me.id}`), 200, 'paid shop is public');

  await must(
    await api('/admin/settings', {
      method: 'PATCH',
      token: admin,
      body: { settings: { shopSubscriptionRequired: 'false' } },
    }),
    200,
    'restore subscription toggle',
  );

  const prisma = new PrismaClient();
  const existingVenue = await prisma.venue.count();
  if (existingVenue === 0) {
    const owner = await prisma.user.findUnique({ where: { email: adminEmail } });
    const plan = await prisma.plan.findFirst({ where: { isDefault: true } });
    if (!owner) fail('admin user missing for the venue fixture');
    const venue = await prisma.venue.create({
      data: {
        ownerId: owner.id,
        name: 'Dry Run Pitch',
        address: '1 Test Road',
        city: 'Lahore',
        sports: ['football'],
        status: 'approved',
        autoAccept: true,
        minAdvanceMinutes: 0,
        planId: plan?.id,
        courts: {
          create: {
            name: 'Turf A',
            sport: 'football',
            pricePerHour: 2000,
            weeklyWindows: {
              create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
                weekday,
                startMinutes: 360,
                endMinutes: 1380,
              })),
            },
          },
        },
      },
    });
    console.log(`Created local venue ${venue.name} so booking can be checked.`);
  }
  await prisma.$disconnect();

  const venues = await must(await api('/venues?limit=1'), 200, 'venue search');
  const venue = venues.items?.[0];
  if (!venue) {
    console.log('Venue search returned no rows, so no booking was created.');
  } else {
    const detail = await must(await api(`/venues/${venue.id}`), 200, 'venue detail');
    const courtId = detail.courts?.[0]?.id;
    if (!courtId) {
      console.log(`Venue search found ${venue.name}. It has no court, so no booking was created.`);
    } else {
      const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
      const slots = await api(`/courts/${courtId}/availability?date=${day}`, { token: buyer });
      const open = (slots.data?.slots ?? slots.data?.items ?? []).find((slot) => slot.available || slot.status === 'open');
      if (slots.status !== 200 || !open) {
        console.log(`Venue search found ${venue.name}. No open slot on ${day}, so no booking was created.`);
      } else {
        const booked = await api('/bookings', {
          method: 'POST',
          token: buyer,
          body: { courtId, date: day, startMinutes: open.startMinutes ?? open.start },
        });
        if (booked.status !== 200 && booked.status !== 201) fail('booking create', booked.data);
        console.log(`Venue booking created for ${venue.name}.`);
      }
    }
  }

  console.log('Shop dry run passed.');
  console.log(`Shops: ${first.shopName}, plus a second page shop, plus paid shop ${thirdCatalog ? third.shopName : ''}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
