ALTER TABLE "master_services"
ADD COLUMN IF NOT EXISTS "duration_minutes" INTEGER;

UPDATE "master_services" ms
SET "duration_minutes" = s."duration_minutes"
FROM "services" s
WHERE s."id" = ms."service_id"
  AND ms."duration_minutes" IS NULL;

ALTER TABLE "master_services"
ALTER COLUMN "duration_minutes" SET NOT NULL;
