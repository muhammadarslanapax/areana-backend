-- Sports shop marketplace. Additive: venue Plan and bookings are untouched.

CREATE TYPE "ShopPayType" AS ENUM ('cod', 'card_at_shop', 'bank_transfer', 'jazzcash', 'easypaisa', 'other');
CREATE TYPE "ShopFulfillment" AS ENUM ('pickup', 'delivery');
CREATE TYPE "ShopOrderStatus" AS ENUM ('placed', 'confirmed', 'ready', 'completed', 'cancelled');

CREATE TABLE "ShopPlan" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "priceYearly" INTEGER NOT NULL DEFAULT 0,
  "freeMonths" INTEGER NOT NULL DEFAULT 3,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShopPlan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Shop" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "lat" DOUBLE PRECISION,
  "lng" DOUBLE PRECISION,
  "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "published" BOOLEAN NOT NULL DEFAULT false,
  "suspendedAt" TIMESTAMP(3),
  "billingPaused" BOOLEAN NOT NULL DEFAULT false,
  "freeUntil" TIMESTAMP(3),
  "paidUntil" TIMESTAMP(3),
  "planId" TEXT,
  "billingStartAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopPayment" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "planId" TEXT,
  "amount" INTEGER NOT NULL,
  "method" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3),
  "periodEnd" TIMESTAMP(3),
  "note" TEXT,
  "recordedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopCategory" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Product" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "categoryId" TEXT,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "pricePkr" INTEGER NOT NULL,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopPayMethod" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "type" "ShopPayType" NOT NULL,
  "label" TEXT NOT NULL,
  "instructions" TEXT NOT NULL DEFAULT '',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopPayMethod_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopCart" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShopCart_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopCartItem" (
  "id" TEXT NOT NULL,
  "cartId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopCartItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopOrder" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "buyerId" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "fulfillment" "ShopFulfillment" NOT NULL,
  "deliveryName" TEXT,
  "deliveryPhone" TEXT,
  "deliveryAddress" TEXT,
  "deliveryCity" TEXT,
  "payMethodType" TEXT NOT NULL,
  "payMethodLabel" TEXT NOT NULL,
  "payMethodInstructions" TEXT NOT NULL DEFAULT '',
  "status" "ShopOrderStatus" NOT NULL DEFAULT 'placed',
  "subtotal" INTEGER NOT NULL,
  "collectedAt" TIMESTAMP(3),
  "cancelReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShopOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopOrderItem" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "productId" TEXT,
  "name" TEXT NOT NULL,
  "unitPrice" INTEGER NOT NULL,
  "qty" INTEGER NOT NULL,
  CONSTRAINT "ShopOrderItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Shop_ownerId_key" ON "Shop"("ownerId");
CREATE INDEX "Shop_published_suspendedAt_city_idx" ON "Shop"("published", "suspendedAt", "city");
CREATE INDEX "ShopPayment_shopId_createdAt_idx" ON "ShopPayment"("shopId", "createdAt");
CREATE UNIQUE INDEX "ShopCategory_shopId_name_key" ON "ShopCategory"("shopId", "name");
CREATE INDEX "ShopCategory_shopId_idx" ON "ShopCategory"("shopId");
CREATE INDEX "Product_shopId_isActive_idx" ON "Product"("shopId", "isActive");
CREATE INDEX "ShopPayMethod_shopId_isActive_idx" ON "ShopPayMethod"("shopId", "isActive");
CREATE UNIQUE INDEX "ShopCart_userId_key" ON "ShopCart"("userId");
CREATE UNIQUE INDEX "ShopCartItem_cartId_productId_key" ON "ShopCartItem"("cartId", "productId");
CREATE UNIQUE INDEX "ShopOrder_code_key" ON "ShopOrder"("code");
CREATE INDEX "ShopOrder_buyerId_createdAt_idx" ON "ShopOrder"("buyerId", "createdAt");
CREATE INDEX "ShopOrder_shopId_status_createdAt_idx" ON "ShopOrder"("shopId", "status", "createdAt");

ALTER TABLE "Shop" ADD CONSTRAINT "Shop_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_planId_fkey" FOREIGN KEY ("planId") REFERENCES "ShopPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShopPayment" ADD CONSTRAINT "ShopPayment_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopPayment" ADD CONSTRAINT "ShopPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "ShopPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShopPayment" ADD CONSTRAINT "ShopPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShopCategory" ADD CONSTRAINT "ShopCategory_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ShopCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShopPayMethod" ADD CONSTRAINT "ShopPayMethod_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopCart" ADD CONSTRAINT "ShopCart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopCartItem" ADD CONSTRAINT "ShopCartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "ShopCart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopCartItem" ADD CONSTRAINT "ShopCartItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShopOrderItem" ADD CONSTRAINT "ShopOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ShopOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopOrderItem" ADD CONSTRAINT "ShopOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Role.ownerId and Role.isActive are in the Prisma schema. Databases created
-- from the later init migration do not have them yet; databases that already
-- do are left unchanged.
ALTER TABLE "Role" ADD COLUMN IF NOT EXISTS "ownerId" TEXT;
ALTER TABLE "Role" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

INSERT INTO "Role" ("id", "name", "scope", "description", "permissions", "isSystem", "isActive", "createdAt")
SELECT
  'seed_shop_owner',
  'shop_owner',
  'shop',
  'Shop owner — manages one sports shop',
  ARRAY['shop.manage','catalog.manage','orders.manage','shop.billing.view']::text[],
  true,
  true,
  CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" WHERE "name" = 'shop_owner' AND "ownerId" IS NULL
);

INSERT INTO "ShopPlan" ("id", "name", "priceYearly", "freeMonths", "isDefault", "createdAt", "updatedAt")
SELECT 'seed_shop_plan', 'Shop', 12000, 3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ShopPlan" WHERE "isDefault" = true);

INSERT INTO "Setting" ("key", "value", "updatedAt")
VALUES ('shopSubscriptionRequired', 'false', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
