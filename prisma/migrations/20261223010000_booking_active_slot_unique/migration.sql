-- Cancelled (and other terminal) bookings must not keep the slot unique
-- key. Overlap checks already ignore those rows; the old full unique
-- index made a rebook after cancel fail as a raw P2002 / 500.
--
-- Pre-check: two live bookings must not already share a start.
--   SELECT "courtId", "date", "startMinutes", COUNT(*)
--   FROM "Booking"
--   WHERE status IN ('pending', 'confirmed')
--   GROUP BY 1, 2, 3 HAVING COUNT(*) > 1;

DROP INDEX IF EXISTS "Booking_courtId_date_startMinutes_key";

CREATE UNIQUE INDEX "Booking_courtId_date_startMinutes_active_key"
  ON "Booking"("courtId", "date", "startMinutes")
  WHERE status IN ('pending', 'confirmed');

-- Owner and player are account roles, never staff assignments.
DELETE FROM "VenueAllowedRole"
WHERE "roleId" IN (
  SELECT id FROM "Role"
  WHERE "ownerId" IS NULL AND name IN ('owner', 'player')
);
