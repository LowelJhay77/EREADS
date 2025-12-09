-- Enhance soft delete system for assessments and students
-- Add deleted_at and deleted_by fields for better audit trails

-- Add deleted_at and deleted_by to assessments table
ALTER TABLE public.assessments 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id);

-- Add deleted_at and deleted_by to students table  
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id);

-- Add indexes for better query performance on soft delete fields
CREATE INDEX IF NOT EXISTS idx_assessments_deleted_at ON public.assessments(deleted_at);
CREATE INDEX IF NOT EXISTS idx_assessments_deleted_by ON public.assessments(deleted_by);
CREATE INDEX IF NOT EXISTS idx_students_deleted_at ON public.students(deleted_at);
CREATE INDEX IF NOT EXISTS idx_students_deleted_by ON public.students(deleted_by);

-- Create a function to handle soft delete with audit trail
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

-- Create a function to restore soft deleted items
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

-- Create a function to purge old soft deleted items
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

-- Update existing soft deleted records to have proper timestamps
-- This is for backward compatibility with existing is_deleted records
UPDATE public.assessments 
SET deleted_at = created_at, deleted_by = NULL 
WHERE is_deleted = true AND deleted_at IS NULL;

UPDATE public.students 
SET deleted_at = created_at, deleted_by = NULL 
WHERE is_deleted = true AND deleted_at IS NULL;

-- Add comments to document the enhanced soft delete system
COMMENT ON COLUMN public.assessments.deleted_at IS 'Timestamp when the assessment was soft deleted';
COMMENT ON COLUMN public.assessments.deleted_by IS 'User ID who performed the soft delete operation';
COMMENT ON COLUMN public.students.deleted_at IS 'Timestamp when the student was soft deleted';
COMMENT ON COLUMN public.students.deleted_by IS 'User ID who performed the soft delete operation';

COMMENT ON FUNCTION soft_delete_with_audit IS 'Soft delete a record with audit trail (deleted_at, deleted_by)';
COMMENT ON FUNCTION restore_soft_deleted IS 'Restore a soft deleted record by clearing soft delete flags';
COMMENT ON FUNCTION purge_old_deleted_items IS 'Permanently delete soft deleted items older than retention period';