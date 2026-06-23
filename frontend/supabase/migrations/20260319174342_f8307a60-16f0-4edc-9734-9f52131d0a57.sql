
-- Add telegram_chat_id to profiles
ALTER TABLE public.profiles ADD COLUMN telegram_chat_id text DEFAULT NULL;

-- Create table for temporary link tokens
CREATE TABLE public.telegram_link_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  used boolean NOT NULL DEFAULT false
);

ALTER TABLE public.telegram_link_tokens ENABLE ROW LEVEL SECURITY;

-- Only authenticated users can create their own tokens
CREATE POLICY "Users can create own link tokens"
ON public.telegram_link_tokens
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can view own tokens
CREATE POLICY "Users can view own tokens"
ON public.telegram_link_tokens
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Admins can manage profiles telegram field (already have update via own profile policy)
-- Service role will handle the bot callback updates
