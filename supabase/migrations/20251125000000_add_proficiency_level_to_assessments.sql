-- ============================================
-- ADD PROFICIENCY LEVEL AND MANUALLY EDITED TO ASSESSMENTS
-- Add proficiency_level and manually_edited columns to assessments table
-- ============================================

-- Step 1: Add proficiency_level column
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS proficiency_level VARCHAR(20) CHECK (proficiency_level IN ('Independent', 'Instructional', 'Frustration'));

-- Step 2: Add manually_edited column for tracking manual overrides
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS manually_edited BOOLEAN DEFAULT FALSE;

-- Step 3: Create index on proficiency_level for efficient filtering
CREATE INDEX IF NOT EXISTS idx_assessments_proficiency 
ON public.assessments(proficiency_level) 
WHERE is_deleted = FALSE;

-- Step 4: Add comment documentation
COMMENT ON COLUMN public.assessments.proficiency_level IS 'Reading proficiency level: Independent, Instructional, or Frustration';
COMMENT ON COLUMN public.assessments.manually_edited IS 'Indicates if word analysis has been manually corrected by teacher';

-- ============================================
-- MIGRATION COMPLETE
-- Assessments table now has:
-- - proficiency_level column (optional, Independent/Instructional/Frustration)
-- - manually_edited column (boolean, default false)
-- - Efficient index for querying by proficiency level
-- ============================================
