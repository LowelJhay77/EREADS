-- Drop and recreate the trigger with better error handling
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;

-- Recreate the function with better logging and error handling
CREATE OR REPLACE FUNCTION public.handle_auth_user_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER 
SET search_path TO 'public'
AS $$
BEGIN
  -- Only create teacher record if the user is confirmed and doesn't already exist
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    BEGIN
      -- Extract name from user metadata or email
      INSERT INTO public.teachers (
        id,
        name, 
        email,
        password_hash
      ) 
      VALUES (
        NEW.id,
        COALESCE(
          NEW.raw_user_meta_data->>'name',
          NEW.raw_user_meta_data->>'full_name', 
          split_part(NEW.email, '@', 1)
        ),
        NEW.email,
        'confirmed_via_email' -- placeholder since password is managed by auth
      )
      ON CONFLICT (id) DO NOTHING;
      
      -- Log successful teacher creation
      RAISE LOG 'Successfully created teacher record for user: %', NEW.email;
      
    EXCEPTION WHEN OTHERS THEN
      -- Log any errors but don't fail the auth process
      RAISE LOG 'Failed to create teacher record for user %: %', NEW.email, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW 
  EXECUTE FUNCTION public.handle_auth_user_confirmed();

-- Also create records for existing confirmed users who don't have teacher records
INSERT INTO public.teachers (id, name, email, password_hash)
SELECT 
  u.id,
  COALESCE(
    u.raw_user_meta_data->>'name',
    u.raw_user_meta_data->>'full_name', 
    split_part(u.email, '@', 1)
  ),
  u.email,
  'confirmed_via_email'
FROM auth.users u
WHERE u.email_confirmed_at IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = u.id)
ON CONFLICT (id) DO NOTHING;