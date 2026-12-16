ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS google_sub text UNIQUE;
