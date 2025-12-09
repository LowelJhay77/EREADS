-- ============================================
-- UPDATE STUDENTS TABLE SCHEMA
-- Add sex column and make section/age required
-- ============================================

-- Step 1: Add sex column with CHECK constraint
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS sex TEXT CHECK (sex IN ('Male', 'Female'));

-- Step 2: Update existing student records with default values
-- Set default section to 'A' for records where section is NULL
UPDATE public.students 
SET section = 'A' 
WHERE section IS NULL OR section = '';

-- Set default age to 7 for records where age is NULL
UPDATE public.students 
SET age = 7 
WHERE age IS NULL;

-- Set default sex to 'Male' for records where sex is NULL
-- (This is just for existing data migration, new records will require explicit value)
UPDATE public.students 
SET sex = 'Male' 
WHERE sex IS NULL;

-- Step 3: Add NOT NULL constraints to section and age columns
ALTER TABLE public.students 
ALTER COLUMN section SET NOT NULL;

ALTER TABLE public.students 
ALTER COLUMN age SET NOT NULL;

ALTER TABLE public.students 
ALTER COLUMN sex SET NOT NULL;

-- Step 4: Add index for better query performance on sex column
CREATE INDEX IF NOT EXISTS idx_students_sex ON public.students(sex);

-- Step 5: Add index for section and grade_level combination
CREATE INDEX IF NOT EXISTS idx_students_grade_section ON public.students(grade_level, section);

-- ============================================
-- MIGRATION COMPLETE
-- Students table now has:
-- - sex column (required, Male or Female)
-- - section column (required)
-- - age column (required)
-- ============================================
