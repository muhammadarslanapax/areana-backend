-- Global storefront catalogue. Shop-only categories stay as they are.

CREATE TYPE "ProductLevel" AS ENUM ('beginner', 'intermediate', 'advanced');

CREATE TABLE "ProductCategory" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "image" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductCategory_slug_key" ON "ProductCategory"("slug");
CREATE UNIQUE INDEX "ProductCategory_name_key" ON "ProductCategory"("name");
CREATE INDEX "ProductCategory_isActive_sortOrder_idx" ON "ProductCategory"("isActive", "sortOrder");

ALTER TABLE "Product"
  ADD COLUMN "catalogCategoryId" TEXT,
  ADD COLUMN "brand" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "compareAtPkr" INTEGER,
  ADD COLUMN "videos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "level" "ProductLevel";

CREATE INDEX "Product_isActive_catalogCategoryId_createdAt_idx" ON "Product"("isActive", "catalogCategoryId", "createdAt");
CREATE INDEX "Product_isActive_level_idx" ON "Product"("isActive", "level");
CREATE INDEX "Product_isActive_pricePkr_idx" ON "Product"("isActive", "pricePkr");

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_catalogCategoryId_fkey"
  FOREIGN KEY ("catalogCategoryId") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "ProductCategory" ("id", "slug", "name", "sortOrder", "isActive", "updatedAt") VALUES
  ('pcat_rackets', 'rackets', 'Rackets', 1, true, CURRENT_TIMESTAMP),
  ('pcat_shoes', 'shoes', 'Shoes', 2, true, CURRENT_TIMESTAMP),
  ('pcat_bags', 'bags', 'Bags', 3, true, CURRENT_TIMESTAMP),
  ('pcat_accessories', 'accessories', 'Accessories', 4, true, CURRENT_TIMESTAMP),
  ('pcat_balls', 'balls', 'Balls', 5, true, CURRENT_TIMESTAMP);
