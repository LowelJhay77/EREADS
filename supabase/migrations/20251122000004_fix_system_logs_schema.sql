-- Fix system_logs table schema
-- Change actor_id to user_id and add user_email column

-- Drop the old index
DROP INDEX IF EXISTS public.idx_system_logs_actor;

-- Rename actor_id to user_id if it exists
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'system_logs' 
    AND column_name = 'actor_id'
  ) THEN
    ALTER TABLE public.system_logs RENAME COLUMN actor_id TO user_id;
  END IF;
END $$;

-- Add user_email column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'system_logs' 
    AND column_name = 'user_email'
  ) THEN
    ALTER TABLE public.system_logs ADD COLUMN user_email TEXT;
  END IF;
END $$;

-- Create the new index
CREATE INDEX IF NOT EXISTS idx_system_logs_user ON public.system_logs(user_id);
