-- ============================================
-- FIX HANDLE_NEW_USER TRIGGER WITH ERROR HANDLING
-- Migration to fix signup timeout issues
-- Adds comprehensive error handling and logging
-- ============================================

-- Drop and recreate the handle_new_user function with robust error handling
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Wrap everything in error handling
  BEGIN
    -- Create profile for new user with structured name fields
    INSERT INTO public.profiles (
      id,
      email,
      first_name,
      last_name,
      middle_initial,
      full_name,
      name,
      role,
      school_name,
      passcode
    ) 
    VALUES (
      NEW.id,
      NEW.email,
      -- Extract first_name from metadata, fallback to email username
      COALESCE(
        NEW.raw_user_meta_data->>'first_name',
        NEW.raw_user_meta_data->>'firstName',
        split_part(NEW.email, '@', 1)
      ),
      -- Extract last_name from metadata, fallback to 'User'
      COALESCE(
        NEW.raw_user_meta_data->>'last_name',
        NEW.raw_user_meta_data->>'lastName',
        'User'
      ),
      -- Extract middle_initial from metadata (optional)
      COALESCE(
        NEW.raw_user_meta_data->>'middle_initial',
        NEW.raw_user_meta_data->>'middleInitial'
      ),
      -- Maintain backward compatibility: construct full_name from structured fields
      COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        CONCAT(
          COALESCE(NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'firstName', split_part(NEW.email, '@', 1)),
          ' ',
          COALESCE(NEW.raw_user_meta_data->>'last_name', NEW.raw_user_meta_data->>'lastName', 'User')
        )
      ),
      -- Maintain backward compatibility: construct name from structured fields
      COALESCE(
        NEW.raw_user_meta_data->>'name',
        CONCAT(
          COALESCE(NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'firstName', split_part(NEW.email, '@', 1)),
          ' ',
          COALESCE(NEW.raw_user_meta_data->>'last_name', NEW.raw_user_meta_data->>'lastName', 'User')
        )
      ),
      -- Extract role from metadata, default to 'teacher'
      COALESCE(NEW.raw_user_meta_data->>'role', 'teacher'),
      -- Extract school_name from metadata, default to 'Pasonanca Elementary School'
      COALESCE(
        NEW.raw_user_meta_data->>'school_name',
        NEW.raw_user_meta_data->>'schoolName',
        'Pasonanca Elementary School'
      ),
      -- Extract passcode from metadata (optional)
      COALESCE(
        NEW.raw_user_meta_data->>'passcode'
      )
    );
    
    -- Log success to system_logs if table exists
    BEGIN
      INSERT INTO public.system_logs (event_type, user_id, description, metadata)
      VALUES (
        'user_profile_created',
        NEW.id,
        'Profile created successfully for new user',
        jsonb_build_object(
          'email', NEW.email,
          'role', COALESCE(NEW.raw_user_meta_data->>'role', 'teacher')
        )
      );
    EXCEPTION WHEN OTHERS THEN
      -- Ignore logging errors, don't fail the trigger
      NULL;
    END;
    
  EXCEPTION WHEN OTHERS THEN
    -- Log the error to system_logs if possible
    BEGIN
      INSERT INTO public.system_logs (event_type, user_id, description, metadata)
      VALUES (
        'user_profile_creation_error',
        NEW.id,
        'Failed to create profile for new user',
        jsonb_build_object(
          'email', NEW.email,
          'error', SQLERRM,
          'sqlstate', SQLSTATE,
          'metadata', NEW.raw_user_meta_data
        )
      );
    EXCEPTION WHEN OTHERS THEN
      -- If we can't even log, just continue
      NULL;
    END;
    
    -- Re-raise the error so signup fails visibly
    RAISE EXCEPTION 'Failed to create user profile: %', SQLERRM;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Ensure the trigger is properly configured
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Grant necessary permissions to ensure trigger can execute
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.profiles TO postgres, anon, authenticated, service_role;
GRANT ALL ON public.system_logs TO postgres, anon, authenticated, service_role;

-- Update function comment
COMMENT ON FUNCTION public.handle_new_user() IS 
'Automatically creates a profile when a new user signs up. 
Extracts structured name fields (first_name, last_name, middle_initial) from metadata.
Maintains backward compatibility with full_name and name fields.
Includes comprehensive error handling and logging to system_logs.
Uses SECURITY DEFINER to bypass RLS policies.';

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Check trigger status
SELECT 
  t.tgname as trigger_name,
  t.tgenabled as enabled,
  p.proname as function_name,
  p.prosecdef as is_security_definer
FROM pg_trigger t
JOIN pg_proc p ON t.tgfoid = p.oid
WHERE t.tgname = 'on_auth_user_created';

-- Check function security settings
SELECT 
  proname as function_name,
  prosecdef as is_security_definer,
  CASE 
    WHEN prosecdef THEN 'YES - Can bypass RLS'
    ELSE 'NO - Will be blocked by RLS'
  END as security_status
FROM pg_proc
WHERE proname = 'handle_new_user';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================
