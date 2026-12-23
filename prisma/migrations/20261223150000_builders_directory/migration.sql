-- Super-admin builders directory: types, companies, and company projects.
CREATE TYPE "BuilderStatus" AS ENUM ('draft', 'published');

CREATE TABLE "BuilderType" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BuilderType_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BuilderType_slug_key" ON "BuilderType"("slug");
CREATE UNIQUE INDEX "BuilderType_name_key" ON "BuilderType"("name");
CREATE INDEX "BuilderType_isActive_sortOrder_idx" ON "BuilderType"("isActive", "sortOrder");

CREATE TABLE "BuilderCompany" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "typeId" TEXT NOT NULL,
  "tagline" TEXT NOT NULL DEFAULT '',
  "about" TEXT NOT NULL DEFAULT '',
  "logoUrl" TEXT,
  "coverUrl" TEXT,
  "galleryUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "phone" TEXT,
  "whatsapp" TEXT,
  "email" TEXT,
  "website" TEXT,
  "address" TEXT,
  "city" TEXT NOT NULL DEFAULT '',
  "lat" DOUBLE PRECISION,
  "lng" DOUBLE PRECISION,
  "services" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "yearsActive" INTEGER,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "status" "BuilderStatus" NOT NULL DEFAULT 'draft',
  "publishedAt" TIMESTAMP(3),
  "seoTitle" TEXT,
  "seoDescription" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BuilderCompany_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BuilderCompany_slug_key" ON "BuilderCompany"("slug");
CREATE INDEX "BuilderCompany_status_publishedAt_idx" ON "BuilderCompany"("status", "publishedAt");
CREATE INDEX "BuilderCompany_status_typeId_city_idx" ON "BuilderCompany"("status", "typeId", "city");
CREATE INDEX "BuilderCompany_typeId_idx" ON "BuilderCompany"("typeId");

ALTER TABLE "BuilderCompany"
  ADD CONSTRAINT "BuilderCompany_typeId_fkey"
  FOREIGN KEY ("typeId") REFERENCES "BuilderType"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "BuilderProject" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "completedYear" INTEGER,
  "clientName" TEXT,
  "coverUrl" TEXT,
  "galleryUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "BuilderStatus" NOT NULL DEFAULT 'draft',
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BuilderProject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BuilderProject_companyId_slug_key" ON "BuilderProject"("companyId", "slug");
CREATE INDEX "BuilderProject_companyId_status_sortOrder_idx" ON "BuilderProject"("companyId", "status", "sortOrder");

ALTER TABLE "BuilderProject"
  ADD CONSTRAINT "BuilderProject_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "BuilderCompany"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "BuilderType" ("id", "slug", "name", "sortOrder", "isActive", "createdAt", "updatedAt")
VALUES
  ('btype_construction', 'construction-company', 'Construction company', 0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('btype_arena_building', 'arena-building-company', 'Arena building company', 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('btype_turf_contractor', 'turf-and-court-contractor', 'Turf and court contractor', 2, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('btype_floodlights', 'floodlights-and-electrical', 'Floodlights and electrical', 3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('btype_equipment', 'sports-equipment', 'Sports equipment', 4, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('btype_other', 'other', 'Other', 5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
