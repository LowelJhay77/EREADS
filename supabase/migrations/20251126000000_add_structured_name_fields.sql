-- ============================================
-- ADD STRUCTURED NAME FIELDS TO PROFILES TABLE
-- Migration for auth-profile-refactor feature
-- ============================================

-- Add new columns for structured names
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS first_name TEXT,
ADD COLUMN IF NOT EXISTS last_name TEXT,
ADD COLUMN IF NOT EXISTS middle_initial TEXT;

-- Migrate existing data from full_name to structured fields
-- This attempts to split full_name into first_name and last_name
UPDATE public.profiles
SET 
  first_name = CASE 
    WHEN full_name IS NOT NULL AND full_name != '' THEN
      TRIM(SPLIT_PART(full_name, ' ', 1))
    ELSE
      TRIM(SPLIT_PART(name, ' ', 1))
  END,
  last_name = CASE 
    WHEN full_name IS NOT NULL AND full_name != '' THEN
      CASE 
        WHEN ARRAY_LENGTH(STRING_TO_ARRAY(full_name, ' '), 1) > 1 THEN
          TRIM(SPLIT_PART(full_name, ' ', 2))
        ELSE
          'User'
      END
    ELSE
      CASE 
        WHEN ARRAY_LENGTH(STRING_TO_ARRAY(name, ' '), 1) > 1 THEN
          TRIM(SPLIT_PART(name, ' ', 2))
        ELSE
          'User'
      END
  END,
  middle_initial = NULL
WHERE first_name IS NULL OR last_name IS NULL;

-- Make first_name and last_name required (NOT NULL)
ALTER TABLE public.profiles 
ALTER COLUMN first_name SET NOT NULL,
ALTER COLUMN last_name SET NOT NULL;

-- Add check constraint for middle_initial (max 2 characters)
ALTER TABLE public.profiles
ADD CONSTRAINT check_middle_initial_length 
CHECK (middle_initial IS NULL OR LENGTH(middle_initial) <= 2);

-- Ensure school_name column exists and has proper constraints
-- (It should already exist from previous migration)
ALTER TABLE public.profiles 
ALTER COLUMN school_name SET DEFAULT 'Pasonanca Elementary School';

-- Ensure passcode column exists
-- (It should already exist from previous migration)

-- Ensure profile_picture_url column exists
-- (It should already exist from previous migration)

-- Create index on name fields for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_first_name ON public.profiles(first_name);
CREATE INDEX IF NOT EXISTS idx_profiles_last_name ON public.profiles(last_name);

-- Add comment to document the migration
COMMENT ON COLUMN public.profiles.first_name IS 'User first name - required field';
COMMENT ON COLUMN public.profiles.last_name IS 'User last name - required field';
COMMENT ON COLUMN public.profiles.middle_initial IS 'User middle initial - optional, max 2 characters';
COMMENT ON COLUMN public.profiles.full_name IS 'Legacy full name field - kept for backward compatibility';
COMMENT ON COLUMN public.profiles.name IS 'Legacy name field - kept for backward compatibility';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================
