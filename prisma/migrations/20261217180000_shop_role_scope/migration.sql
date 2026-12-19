-- New role scope for shop owners. Kept in its own migration so the
-- value is committed before any later statement uses it.
ALTER TYPE "RoleScope" ADD VALUE IF NOT EXISTS 'shop';
