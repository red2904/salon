ALTER TABLE "master_services" ADD COLUMN IF NOT EXISTS "duration_minutes" INTEGER;

UPDATE "master_services" ms
SET "duration_minutes" = s."duration_minutes"
FROM "services" s
WHERE ms."service_id" = s."id"
  AND ms."duration_minutes" IS NULL;

UPDATE "master_services"
SET "duration_minutes" = 60
WHERE "duration_minutes" IS NULL;

ALTER TABLE "master_services"
ALTER COLUMN "duration_minutes" SET NOT NULL;

ALTER TABLE "services"
DROP COLUMN IF EXISTS "duration_minutes";
