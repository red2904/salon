CREATE TABLE IF NOT EXISTS "salon_settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL DEFAULT 'Порядок',
  "phone" TEXT,
  "address" TEXT,
  "email" TEXT,
  "work_hours" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "salon_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "salon_settings" ("name", "phone", "address", "email", "work_hours")
SELECT 'Порядок', '+7 (495) 123-45-67', 'Москва, ул. Пример, 12', 'info@poryadok.ru', '09:00 – 21:00'
WHERE NOT EXISTS (SELECT 1 FROM "salon_settings");
