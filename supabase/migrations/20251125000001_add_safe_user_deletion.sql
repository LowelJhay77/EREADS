-- ============================================
-- SAFE USER DELETION FUNCTION
-- Creates a function to properly delete users and all their data
-- ============================================

-- Create a function that admins can call to safely delete users
CREATE OR REPLACE FUNCTION public.delete_user_safely(user_id_to_delete UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Only allow admins to delete users
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;

  -- Delete in order to respect foreign key constraints
  
  -- 1. Delete assessments (references students)
  DELETE FROM public.assessments 
  WHERE student_id IN (
    SELECT id FROM public.students WHERE teacher_id = user_id_to_delete
  );
  
  -- 2. Delete students
  DELETE FROM public.students WHERE teacher_id = user_id_to_delete;
  
  -- 3. Delete custom stories
  DELETE FROM public.stories WHERE teacher_id = user_id_to_delete;
  
  -- 4. Delete preferences
  DELETE FROM public.preferences WHERE teacher_id = user_id_to_delete;
  
  -- 5. Nullify system logs (keep logs but remove user reference)
  UPDATE public.system_logs 
  SET user_id = NULL 
  WHERE user_id = user_id_to_delete;
  
  -- 6. Delete profile
  DELETE FROM public.profiles WHERE id = user_id_to_delete;
  
  -- 7. Delete from auth.users (this requires service role in practice)
  -- Note: This part typically needs to be done via Supabase Admin API
  -- The cascade should work now that profile is deleted
  
  RETURN TRUE;
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to delete user: %', SQLERRM;
    RETURN FALSE;
END;
$;

-- Grant execute permission to authenticated users (function checks for admin role)
GRANT EXECUTE ON FUNCTION public.delete_user_safely(UUID) TO authenticated;

-- ============================================
-- MIGRATION COMPLETE
-- Admins can now call: SELECT public.delete_user_safely('user-uuid-here');
-- ============================================
