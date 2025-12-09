-- ============================================
-- COMPREHENSIVE FIXES SCHEMA UPDATES
-- Add edit history table and Philippine standards configuration
-- ============================================

-- Create edit_history table for tracking manual assessment modifications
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

-- Add indexes for edit_history table
CREATE INDEX IF NOT EXISTS idx_edit_history_assessment ON public.edit_history(assessment_id);
CREATE INDEX IF NOT EXISTS idx_edit_history_user ON public.edit_history(user_id);
CREATE INDEX IF NOT EXISTS idx_edit_history_timestamp ON public.edit_history(timestamp DESC);

-- Create Philippine standards configuration table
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

-- Add index for Philippine standards
CREATE INDEX IF NOT EXISTS idx_philippine_standards_grade ON public.philippine_standards(grade_level);
CREATE INDEX IF NOT EXISTS idx_philippine_standards_active ON public.philippine_standards(is_active);

-- Insert default Philippine standards for common grade levels
INSERT INTO public.philippine_standards (
  grade_level, 
  wpm_target, 
  accuracy_target,
  accuracy_independent_threshold,
  accuracy_instructional_threshold,
  accuracy_frustration_threshold
) VALUES
  ('Kindergarten', 20, 95.0, 95.0, 90.0, 89.0),
  ('Grade 1', 30, 95.0, 95.0, 90.0, 89.0),
  ('Grade 2', 50, 95.0, 95.0, 90.0, 89.0),
  ('Grade 3', 70, 95.0, 95.0, 90.0, 89.0),
  ('Grade 4', 90, 95.0, 95.0, 90.0, 89.0),
  ('Grade 5', 110, 95.0, 95.0, 90.0, 89.0),
  ('Grade 6', 130, 95.0, 95.0, 90.0, 89.0)
ON CONFLICT (grade_level) DO NOTHING;

-- Add manually_edited column to assessments table if it doesn't exist
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS manually_edited BOOLEAN DEFAULT false;

-- Add updated_at column to assessments table for tracking modifications
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Add proficiency_level column to assessments if it doesn't exist (should be from previous migration)
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS proficiency_level TEXT CHECK (proficiency_level IN ('Independent', 'Instructional', 'Frustration'));

-- Create function to update assessment's updated_at timestamp
CREATE OR REPLACE FUNCTION update_assessment_timestamp()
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

-- Create function to log edit history when word analysis is modified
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

-- Enable Row Level Security for new tables
ALTER TABLE public.edit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.philippine_standards ENABLE ROW LEVEL SECURITY;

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

-- Add comments to document the new tables and columns
COMMENT ON TABLE public.edit_history IS 'Tracks manual edits made to assessment word analysis by teachers';
COMMENT ON COLUMN public.edit_history.assessment_id IS 'Reference to the assessment that was edited';
COMMENT ON COLUMN public.edit_history.user_id IS 'User who made the edit';
COMMENT ON COLUMN public.edit_history.word_index IS 'Index of the word that was modified in the word_analysis array';
COMMENT ON COLUMN public.edit_history.old_status IS 'Previous status of the word (correct/incorrect/skipped)';
COMMENT ON COLUMN public.edit_history.new_status IS 'New status of the word (correct/incorrect/skipped)';
COMMENT ON COLUMN public.edit_history.timestamp IS 'When the edit was made';

COMMENT ON TABLE public.philippine_standards IS 'Configuration for Philippine Department of Education assessment standards';
COMMENT ON COLUMN public.philippine_standards.grade_level IS 'Grade level for these standards';
COMMENT ON COLUMN public.philippine_standards.wpm_calculation_method IS 'Method to use for WPM calculation (standard or deped_approved)';
COMMENT ON COLUMN public.philippine_standards.accuracy_independent_threshold IS 'Minimum accuracy for Independent reading level';
COMMENT ON COLUMN public.philippine_standards.accuracy_instructional_threshold IS 'Minimum accuracy for Instructional reading level';
COMMENT ON COLUMN public.philippine_standards.accuracy_frustration_threshold IS 'Maximum accuracy for Frustration reading level';
COMMENT ON COLUMN public.philippine_standards.wpm_target IS 'Target words per minute for this grade level';
COMMENT ON COLUMN public.philippine_standards.accuracy_target IS 'Target accuracy percentage for this grade level';

COMMENT ON COLUMN public.assessments.manually_edited IS 'Flag indicating if the assessment word analysis has been manually modified';
COMMENT ON COLUMN public.assessments.updated_at IS 'Timestamp of last modification to the assessment';

-- ============================================
-- MIGRATION COMPLETE
-- Added:
-- - edit_history table for tracking manual assessment modifications
-- - philippine_standards table for DepEd-approved calculation methods
-- - manually_edited flag to assessments table
-- - updated_at timestamp to assessments table
-- - Proper RLS policies for all new tables
-- ============================================