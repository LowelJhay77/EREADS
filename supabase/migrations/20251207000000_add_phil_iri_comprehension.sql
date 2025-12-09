-- ============================================
-- ADD PHIL-IRI COMPREHENSION METRICS TO ASSESSMENTS
-- Add comprehension_accuracy and comprehension_level columns to assessments table
-- for Phil-IRI (Philippine Informal Reading Inventory) Oral Reading Profile integration
-- ============================================

-- Step 1: Add comprehension_accuracy column
-- Stores the percentage of comprehension questions answered correctly (0-100)
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS comprehension_accuracy DECIMAL(5,2) CHECK (comprehension_accuracy >= 0 AND comprehension_accuracy <= 100);

-- Step 2: Add comprehension_level column
-- Stores the Phil-IRI Oral Reading Level for Comprehension
-- Independent: >= 80%, Instructional: 59-79%, Frustration: <= 58%
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS comprehension_level TEXT CHECK (comprehension_level IN ('Independent', 'Instructional', 'Frustration'));

-- Step 3: Create index on comprehension_level for efficient filtering
CREATE INDEX IF NOT EXISTS idx_assessments_comprehension_level 
ON public.assessments(comprehension_level) 
WHERE is_deleted = FALSE;

-- Step 4: Add comment documentation
COMMENT ON COLUMN public.assessments.comprehension_accuracy IS 'Phil-IRI Comprehension Score: percentage of comprehension questions answered correctly (0-100)';
COMMENT ON COLUMN public.assessments.comprehension_level IS 'Phil-IRI Oral Reading Level (Comprehension): Independent (>=80%), Instructional (59-79%), or Frustration (<=58%)';

-- ============================================
-- MIGRATION COMPLETE
-- Assessments table now has Phil-IRI comprehension metrics:
-- - comprehension_accuracy column (optional, DECIMAL(5,2), 0-100)
-- - comprehension_level column (optional, TEXT, Independent/Instructional/Frustration)
-- - Efficient index for querying by comprehension level
-- 
-- Note: These columns are nullable to maintain backward compatibility
-- with existing assessments that don't have comprehension data
-- ============================================
