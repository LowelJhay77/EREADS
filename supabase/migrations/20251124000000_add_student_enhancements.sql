-- ============================================
-- ADD STUDENT ENHANCEMENTS
-- Add middle_initial, suffix, and has_completed_assessment columns
-- ============================================

-- Step 1: Add middle_initial column (single character)
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS middle_initial VARCHAR(1);

-- Step 2: Add suffix column with CHECK constraint
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS suffix VARCHAR(10) CHECK (suffix IN ('Jr.', 'Sr.', 'III'));

-- Step 3: Add has_completed_assessment column for Done status tracking
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS has_completed_assessment BOOLEAN DEFAULT FALSE;

-- Step 4: Create index on (teacher_id, has_completed_assessment) for efficient queries
CREATE INDEX IF NOT EXISTS idx_students_teacher_completed 
ON public.students(teacher_id, has_completed_assessment) 
WHERE is_deleted = FALSE;

-- Step 5: Add comment documentation
COMMENT ON COLUMN public.students.middle_initial IS 'Optional single-letter middle name abbreviation';
COMMENT ON COLUMN public.students.suffix IS 'Name suffix: Jr., Sr., or III';
COMMENT ON COLUMN public.students.has_completed_assessment IS 'Tracks if student has completed an assessment (one-and-done rule)';

-- ============================================
-- MIGRATION COMPLETE
-- Students table now has:
-- - middle_initial column (optional, single character)
-- - suffix column (optional, Jr., Sr., or III)
-- - has_completed_assessment column (boolean, default false)
-- - Efficient index for querying completed students by teacher
-- ============================================
