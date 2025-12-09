-- ============================================
-- COMPLETE DATABASE SCHEMA UPDATE
-- Brings database up to current application requirements
-- Date: December 3, 2025
-- ============================================

-- ============================================
-- 1. ADD MISSING COLUMNS TO ASSESSMENTS TABLE
-- ============================================

-- Add transcribed_text column if it doesn't exist
ALTER TABLE public.assessments
ADD COLUMN IF NOT EXISTS transcribed_text TEXT;

-- Add manually_edited column if it doesn't exist
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS manually_edited BOOLEAN DEFAULT false;

-- Add updated_at column if it doesn't exist
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Add proficiency_level column if it doesn't exist (should already exist from previous migration)
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS proficiency_level TEXT CHECK (proficiency_level IN ('Independent', 'Instructional', 'Frustration'));

-- Add soft delete columns to assessments
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id);

-- ============================================
-- 2. ADD MISSING COLUMNS TO STUDENTS TABLE
-- ============================================

-- Add soft delete columns to students (if not already present)
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id);

-- Add updated_at column to students
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Ensure all enhanced student fields exist (should be from previous migrations)
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS middle_initial TEXT,
ADD COLUMN IF NOT EXISTS suffix TEXT CHECK (suffix IN ('Jr.', 'Sr.', 'III')),
ADD COLUMN IF NOT EXISTS sex TEXT CHECK (sex IN ('Male', 'Female')),
ADD COLUMN IF NOT EXISTS has_completed_assessment BOOLEAN DEFAULT false;

-- ============================================
-- 3. ADD MISSING COLUMNS TO PROFILES TABLE
-- ============================================

-- Add structured name fields to profiles (if not already present)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS first_name TEXT,
ADD COLUMN IF NOT EXISTS last_name TEXT,
ADD COLUMN IF NOT EXISTS middle_initial TEXT;

-- ============================================
-- 4. CREATE EDIT HISTORY TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.edit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  word_index INTEGER NOT NULL,
  old_status TEXT NOT NULL CHECK (old_status IN ('correct', 'incorrect', 'skipped')),
  new_status TEXT NOT NULL CHECK (new_status IN ('correct', 'incorrect', 'skipped')),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================
-- 5. CREATE PHILIPPINE STANDARDS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.philippine_standards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grade_level TEXT NOT NULL UNIQUE,
  wpm_calculation_method TEXT NOT NULL DEFAULT 'deped_approved' CHECK (wpm_calculation_method IN ('standard', 'deped_approved')),
  accuracy_independent_threshold DECIMAL NOT NULL DEFAULT 95.0,
  accuracy_instructional_threshold DECIMAL NOT NULL DEFAULT 90.0,
  accuracy_frustration_threshold DECIMAL NOT NULL DEFAULT 89.0,
  wpm_target INTEGER NOT NULL,
  accuracy_target DECIMAL NOT NULL DEFAULT 95.0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================
-- 6. ADD INDEXES FOR PERFORMANCE
-- ============================================

-- Indexes for edit_history table
CREATE INDEX IF NOT EXISTS idx_edit_history_assessment ON public.edit_history(assessment_id);
CREATE INDEX IF NOT EXISTS idx_edit_history_user ON public.edit_history(user_id);
CREATE INDEX IF NOT EXISTS idx_edit_history_timestamp ON public.edit_history(timestamp DESC);

-- Indexes for Philippine standards
CREATE INDEX IF NOT EXISTS idx_philippine_standards_grade ON public.philippine_standards(grade_level);
CREATE INDEX IF NOT EXISTS idx_philippine_standards_active ON public.philippine_standards(is_active);

-- Indexes for soft delete fields
CREATE INDEX IF NOT EXISTS idx_assessments_deleted_at ON public.assessments(deleted_at);
CREATE INDEX IF NOT EXISTS idx_assessments_deleted_by ON public.assessments(deleted_by);
CREATE INDEX IF NOT EXISTS idx_students_deleted_at ON public.students(deleted_at);
CREATE INDEX IF NOT EXISTS idx_students_deleted_by ON public.students(deleted_by);

-- ============================================
-- 7. INSERT DEFAULT PHILIPPINE STANDARDS
-- ============================================

INSERT INTO public.philippine_standards (
  grade_level, 
  wpm_target, 
  accuracy_target,
  accuracy_independent_threshold,
  accuracy_instructional_threshold,
  accuracy_frustration_threshold
) VALUES
  ('Grade 1', 30, 95.0, 95.0, 90.0, 89.0),
  ('Grade 2', 50, 95.0, 95.0, 90.0, 89.0),
  ('Grade 3', 70, 95.0, 95.0, 90.0, 89.0),
  ('Grade 4', 90, 95.0, 95.0, 90.0, 89.0),
  ('Grade 5', 110, 95.0, 95.0, 90.0, 89.0),
  ('Grade 6', 130, 95.0, 95.0, 90.0, 89.0)
ON CONFLICT (grade_level) DO NOTHING;

-- ============================================
-- 8. CREATE FUNCTIONS AND TRIGGERS
-- ============================================

-- Function to update assessment's updated_at timestamp
CREATE OR REPLACE FUNCTION update_assessment_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update student's updated_at timestamp
CREATE OR REPLACE FUNCTION update_student_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at on assessment changes
DROP TRIGGER IF EXISTS trigger_update_assessment_timestamp ON public.assessments;
CREATE TRIGGER trigger_update_assessment_timestamp
  BEFORE UPDATE ON public.assessments
  FOR EACH ROW
  EXECUTE FUNCTION update_assessment_timestamp();

-- Create trigger to automatically update updated_at on student changes
DROP TRIGGER IF EXISTS trigger_update_student_timestamp ON public.students;
CREATE TRIGGER trigger_update_student_timestamp
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION update_student_timestamp();

-- Function to log edit history when word analysis is modified
CREATE OR REPLACE FUNCTION log_word_analysis_edit()
RETURNS TRIGGER AS $$
BEGIN
  -- Mark assessment as manually edited
  NEW.manually_edited = true;
  
  -- The actual edit history logging will be handled by the application
  -- since we need to compare individual word statuses in the JSONB
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to mark assessments as manually edited
DROP TRIGGER IF EXISTS trigger_log_word_analysis_edit ON public.assessments;
CREATE TRIGGER trigger_log_word_analysis_edit
  BEFORE UPDATE OF word_analysis ON public.assessments
  FOR EACH ROW
  EXECUTE FUNCTION log_word_analysis_edit();

-- ============================================
-- 9. SOFT DELETE FUNCTIONS
-- ============================================

-- Function to handle soft delete with audit trail
CREATE OR REPLACE FUNCTION soft_delete_with_audit(
  table_name TEXT,
  record_id UUID,
  user_id UUID DEFAULT auth.uid()
) RETURNS BOOLEAN AS $$
DECLARE
  sql_query TEXT;
BEGIN
  -- Build dynamic SQL query for soft delete
  sql_query := format(
    'UPDATE %I SET is_deleted = true, deleted_at = now(), deleted_by = %L WHERE id = %L',
    table_name, user_id, record_id
  );
  
  -- Execute the query
  EXECUTE sql_query;
  
  -- Return success
  RETURN true;
EXCEPTION
  WHEN OTHERS THEN
    -- Return failure on any error
    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to restore soft deleted items
CREATE OR REPLACE FUNCTION restore_soft_deleted(
  table_name TEXT,
  record_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
  sql_query TEXT;
BEGIN
  -- Build dynamic SQL query for restore
  sql_query := format(
    'UPDATE %I SET is_deleted = false, deleted_at = NULL, deleted_by = NULL WHERE id = %L',
    table_name, record_id
  );
  
  -- Execute the query
  EXECUTE sql_query;
  
  -- Return success
  RETURN true;
EXCEPTION
  WHEN OTHERS THEN
    -- Return failure on any error
    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to purge old soft deleted items
CREATE OR REPLACE FUNCTION purge_old_deleted_items(
  retention_days INTEGER DEFAULT 30
) RETURNS TABLE(table_name TEXT, purged_count BIGINT) AS $$
DECLARE
  cutoff_date TIMESTAMP WITH TIME ZONE;
  assessment_count BIGINT;
  student_count BIGINT;
BEGIN
  -- Calculate cutoff date
  cutoff_date := now() - (retention_days || ' days')::INTERVAL;
  
  -- Purge old deleted assessments
  DELETE FROM public.assessments 
  WHERE is_deleted = true 
    AND deleted_at IS NOT NULL 
    AND deleted_at < cutoff_date;
  GET DIAGNOSTICS assessment_count = ROW_COUNT;
  
  -- Purge old deleted students
  DELETE FROM public.students 
  WHERE is_deleted = true 
    AND deleted_at IS NOT NULL 
    AND deleted_at < cutoff_date;
  GET DIAGNOSTICS student_count = ROW_COUNT;
  
  -- Return results
  RETURN QUERY VALUES 
    ('assessments'::TEXT, assessment_count),
    ('students'::TEXT, student_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 10. ENABLE ROW LEVEL SECURITY FOR NEW TABLES
-- ============================================

-- Enable RLS for new tables
ALTER TABLE public.edit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.philippine_standards ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 11. CREATE RLS POLICIES FOR NEW TABLES
-- ============================================

-- Edit history policies: Teachers can view edit history for their students' assessments
CREATE POLICY "Teachers can view edit history for their students"
  ON public.edit_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.students s ON a.student_id = s.id
      WHERE a.id = edit_history.assessment_id
      AND s.teacher_id = auth.uid()
    )
  );

-- Teachers can create edit history entries for their students' assessments
CREATE POLICY "Teachers can create edit history for their students"
  ON public.edit_history
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.students s ON a.student_id = s.id
      WHERE a.id = edit_history.assessment_id
      AND s.teacher_id = auth.uid()
    )
  );

-- Philippine standards policies: All authenticated users can read standards
CREATE POLICY "Authenticated users can view Philippine standards"
  ON public.philippine_standards
  FOR SELECT
  USING (
    auth.role() = 'authenticated'
    AND is_active = true
  );

-- Only admins can modify Philippine standards
CREATE POLICY "Admins can manage Philippine standards"
  ON public.philippine_standards
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Admins can view all edit history
CREATE POLICY "Admins can view all edit history"
  ON public.edit_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- ============================================
-- 12. UPDATE EXISTING SOFT DELETED RECORDS
-- ============================================

-- Update existing soft deleted records to have proper timestamps
-- This is for backward compatibility with existing is_deleted records
UPDATE public.assessments 
SET deleted_at = created_at, deleted_by = NULL 
WHERE is_deleted = true AND deleted_at IS NULL;

UPDATE public.students 
SET deleted_at = created_at, deleted_by = NULL 
WHERE is_deleted = true AND deleted_at IS NULL;

-- ============================================
-- 13. ADD COMMENTS FOR DOCUMENTATION
-- ============================================

-- Comments for assessments table
COMMENT ON COLUMN public.assessments.transcribed_text IS 'Raw transcription from AssemblyAI for debugging and analysis purposes';
COMMENT ON COLUMN public.assessments.manually_edited IS 'Flag indicating if the assessment word analysis has been manually modified';
COMMENT ON COLUMN public.assessments.updated_at IS 'Timestamp of last modification to the assessment';
COMMENT ON COLUMN public.assessments.deleted_at IS 'Timestamp when the assessment was soft deleted';
COMMENT ON COLUMN public.assessments.deleted_by IS 'User ID who performed the soft delete operation';

-- Comments for students table
COMMENT ON COLUMN public.students.deleted_at IS 'Timestamp when the student was soft deleted';
COMMENT ON COLUMN public.students.deleted_by IS 'User ID who performed the soft delete operation';
COMMENT ON COLUMN public.students.updated_at IS 'Timestamp of last modification to the student record';
COMMENT ON COLUMN public.students.has_completed_assessment IS 'Flag indicating if student has completed at least one assessment';

-- Comments for new tables
COMMENT ON TABLE public.edit_history IS 'Tracks manual edits made to assessment word analysis by teachers';
COMMENT ON COLUMN public.edit_history.assessment_id IS 'Reference to the assessment that was edited';
COMMENT ON COLUMN public.edit_history.user_id IS 'User who made the edit';
COMMENT ON COLUMN public.edit_history.word_index IS 'Index of the word that was modified in the word_analysis array';
COMMENT ON COLUMN public.edit_history.old_status IS 'Previous status of the word (correct/incorrect/skipped)';
COMMENT ON COLUMN public.edit_history.new_status IS 'New status of the word (correct/incorrect/skipped)';

COMMENT ON TABLE public.philippine_standards IS 'Configuration for Philippine Department of Education assessment standards';
COMMENT ON COLUMN public.philippine_standards.grade_level IS 'Grade level for these standards';
COMMENT ON COLUMN public.philippine_standards.wpm_calculation_method IS 'Method to use for WPM calculation (standard or deped_approved)';
COMMENT ON COLUMN public.philippine_standards.accuracy_independent_threshold IS 'Minimum accuracy for Independent reading level';
COMMENT ON COLUMN public.philippine_standards.accuracy_instructional_threshold IS 'Minimum accuracy for Instructional reading level';
COMMENT ON COLUMN public.philippine_standards.accuracy_frustration_threshold IS 'Maximum accuracy for Frustration reading level';
COMMENT ON COLUMN public.philippine_standards.wpm_target IS 'Target words per minute for this grade level';
COMMENT ON COLUMN public.philippine_standards.accuracy_target IS 'Target accuracy percentage for this grade level';

-- Comments for functions
COMMENT ON FUNCTION soft_delete_with_audit IS 'Soft delete a record with audit trail (deleted_at, deleted_by)';
COMMENT ON FUNCTION restore_soft_deleted IS 'Restore a soft deleted record by clearing soft delete flags';
COMMENT ON FUNCTION purge_old_deleted_items IS 'Permanently delete soft deleted items older than retention period';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

-- Summary of changes:
-- ✅ Added missing columns to assessments table (transcribed_text, manually_edited, updated_at, deleted_at, deleted_by)
-- ✅ Added missing columns to students table (deleted_at, deleted_by, updated_at)
-- ✅ Added structured name fields to profiles table (first_name, last_name, middle_initial)
-- ✅ Created edit_history table for tracking manual assessment modifications
-- ✅ Created philippine_standards table for DepEd-approved calculation methods
-- ✅ Added all necessary indexes for performance
-- ✅ Created functions and triggers for automatic timestamp updates
-- ✅ Created soft delete management functions
-- ✅ Added proper RLS policies for all new tables
-- ✅ Inserted default Philippine standards data
-- ✅ Added comprehensive documentation comments

-- Your database is now fully up to date with the latest application requirements!