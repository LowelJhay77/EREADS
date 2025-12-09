-- ============================================
-- UPDATE HANDLE_NEW_USER TRIGGER FUNCTION
-- Migration for auth-profile-refactor feature
-- Updates trigger to handle structured name fields
-- ============================================

-- Drop and recreate the handle_new_user function with updated logic
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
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
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure the trigger exists (it should already be created)
-- This is idempotent - it will only create if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

-- Add comment to document the update
COMMENT ON FUNCTION public.handle_new_user() IS 
'Automatically creates a profile when a new user signs up. 
Extracts structured name fields (first_name, last_name, middle_initial) from metadata.
Maintains backward compatibility with full_name and name fields.
Stores passcode and school_name from metadata.';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================
