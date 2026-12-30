-- Download window: the last day clients (and guests) can download, Melbourne time.
-- Existing albums get the date the gallery page already showed: created + 90 days (package terms).
ALTER TABLE "Album" ADD COLUMN "downloadsUntil" DATE;

UPDATE "Album" SET "downloadsUntil" = ((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Australia/Melbourne')::date + 90);

ALTER TABLE "Album" ALTER COLUMN "downloadsUntil" SET NOT NULL;
