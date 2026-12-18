-- Collapse the districts that are the same place written in the other language.
--
-- Only the eleven strings below are rewritten: each is an exact translation of an area the
-- market's list already carries, so nothing is guessed. Every other stored district stays
-- exactly as it is (the canonical list was widened to cover the real areas instead).
-- Run with: psql "$DATABASE_URL" -f prisma/sql/normalise_district_aliases.sql
BEGIN;

UPDATE "Salon" SET "district" = 'الخليج التجاري' WHERE "district" = 'Business Bay'  AND "country" = 'AE';
UPDATE "Salon" SET "district" = 'دبي مارينا'     WHERE "district" = 'Dubai Marina'  AND "country" = 'AE';
UPDATE "Salon" SET "district" = 'جميرا'          WHERE "district" IN ('Jumeirah 1','Jumeirah 2','Jumeirah 3') AND "country" = 'AE';
UPDATE "Salon" SET "district" = 'الخالدية'       WHERE "district" IN ('Al Khalidiyah','Al Khalidiyyah') AND "country" = 'AE';
UPDATE "Salon" SET "district" = 'الشاطئ'         WHERE "district" = 'Ash Shati'     AND "country" = 'SA';
UPDATE "Salon" SET "district" = 'الملقا'         WHERE "district" = 'Al Malqa'      AND "country" = 'SA';
UPDATE "Salon" SET "district" = 'جيرماسويا'      WHERE "district" = 'Germasogeia'   AND "country" = 'CY';
UPDATE "Salon" SET "district" = 'سترافولوس'      WHERE "district" = 'Strovolos'     AND "country" = 'CY';

-- the same spellings on the user rows, which carry the area she signed up with
UPDATE "User" SET "district" = 'الخليج التجاري' WHERE "district" = 'Business Bay';
UPDATE "User" SET "district" = 'دبي مارينا'     WHERE "district" = 'Dubai Marina';
UPDATE "User" SET "district" = 'جميرا'          WHERE "district" IN ('Jumeirah 1','Jumeirah 2','Jumeirah 3');
UPDATE "User" SET "district" = 'الخالدية'       WHERE "district" IN ('Al Khalidiyah','Al Khalidiyyah');
UPDATE "User" SET "district" = 'الشاطئ'         WHERE "district" = 'Ash Shati';
UPDATE "User" SET "district" = 'الملقا'         WHERE "district" = 'Al Malqa';
UPDATE "User" SET "district" = 'جيرماسويا'      WHERE "district" = 'Germasogeia';
UPDATE "User" SET "district" = 'سترافولوس'      WHERE "district" = 'Strovolos';

COMMIT;
