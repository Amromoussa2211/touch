-- A stylist cannot be booked twice at the same instant.
-- Cancelled / declined / no-show rows fall out of the index, so the slot frees up again.
CREATE UNIQUE INDEX IF NOT EXISTS "booking_staff_slot_unique"
  ON "Booking" ("staffId", "startsAt")
  WHERE "staffId" IS NOT NULL AND "status" IN ('PENDING', 'CONFIRMED');
