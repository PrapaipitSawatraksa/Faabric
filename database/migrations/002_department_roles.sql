BEGIN;

ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS requested_role text;
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

ALTER TABLE public.app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE public.app_users ADD CONSTRAINT app_users_role_check
  CHECK (role IN ('admin', 'plant_admin', 'user', 'engineering', 'qc'));

ALTER TABLE public.app_users DROP CONSTRAINT IF EXISTS app_users_requested_role_check;
ALTER TABLE public.app_users ADD CONSTRAINT app_users_requested_role_check
  CHECK (requested_role IN ('admin', 'plant_admin', 'user', 'engineering', 'qc'));

COMMIT;
