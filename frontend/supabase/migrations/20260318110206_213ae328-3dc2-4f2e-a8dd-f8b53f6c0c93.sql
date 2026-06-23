
-- Add 'master' to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'master';

-- Add new columns to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_name text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_name text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS patronymic text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS birth_date date;

-- Add user_id to masters table to link to auth users
ALTER TABLE masters ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Create master_services linking table
CREATE TABLE IF NOT EXISTS master_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  master_id uuid NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(master_id, service_id)
);

-- Create master_availability table
CREATE TABLE IF NOT EXISTS master_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  master_id uuid NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
  available_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_booked boolean NOT NULL DEFAULT false,
  appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(master_id, available_date, start_time)
);

-- RLS for master_services
ALTER TABLE master_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view master_services" ON master_services FOR SELECT USING (true);

CREATE POLICY "Masters can manage own services" ON master_services FOR ALL USING (
  EXISTS (SELECT 1 FROM masters WHERE masters.id = master_services.master_id AND masters.user_id = auth.uid())
);

CREATE POLICY "Admins can manage master_services" ON master_services FOR ALL USING (
  has_role(auth.uid(), 'admin'::app_role)
);

-- RLS for master_availability
ALTER TABLE master_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view availability" ON master_availability FOR SELECT USING (true);

CREATE POLICY "Masters can manage own availability" ON master_availability FOR ALL USING (
  EXISTS (SELECT 1 FROM masters WHERE masters.id = master_availability.master_id AND masters.user_id = auth.uid())
);

CREATE POLICY "Admins can manage availability" ON master_availability FOR ALL USING (
  has_role(auth.uid(), 'admin'::app_role)
);

-- Update handle_new_user to use new columns
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, first_name, last_name, patronymic, phone)
  VALUES (
    NEW.id,
    CONCAT_WS(' ', 
      COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'patronymic', '')
    ),
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'patronymic', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  );
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'client');
  
  RETURN NEW;
END;
$$;

-- Enable realtime for master_availability
ALTER PUBLICATION supabase_realtime ADD TABLE public.master_availability;
