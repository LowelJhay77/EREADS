-- ============================================
-- COMPLETE EREAD MOBILE APP DATABASE SETUP
-- This script creates all required tables for the mobile app
-- ============================================

-- Create helper function for timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 1. PROFILES TABLE (User Management)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student', 'support')),
  school_name TEXT,
  passcode TEXT,
  profile_picture_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;

-- RLS Policies
CREATE POLICY "Users can view their own profile" 
  ON public.profiles FOR SELECT 
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE 
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT 
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete profiles"
  ON public.profiles FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 2. AUTO-CREATE PROFILE ON SIGNUP
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, name, role, school_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(NEW.raw_user_meta_data->>'role', 'teacher'),
    NEW.raw_user_meta_data->>'school_name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 3. STORIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  language TEXT NOT NULL,
  word_count INTEGER NOT NULL,
  teacher_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  is_custom BOOLEAN DEFAULT false,
  is_global BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_stories_language_grade ON public.stories(language, grade_level);
CREATE INDEX IF NOT EXISTS idx_stories_active ON public.stories(is_active);
CREATE INDEX IF NOT EXISTS idx_stories_global ON public.stories(is_global);
CREATE INDEX IF NOT EXISTS idx_stories_teacher_custom ON public.stories(teacher_id, is_custom);

-- Enable RLS
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Teachers can view active stories" ON public.stories;
DROP POLICY IF EXISTS "Admins can manage stories" ON public.stories;
DROP POLICY IF EXISTS "Teachers can view global and own custom stories" ON public.stories;
DROP POLICY IF EXISTS "Teachers can create custom stories" ON public.stories;
DROP POLICY IF EXISTS "Teachers can update their own custom stories" ON public.stories;
DROP POLICY IF EXISTS "Teachers can delete their own custom stories" ON public.stories;
DROP POLICY IF EXISTS "Admins can manage global stories" ON public.stories;

-- RLS Policies
CREATE POLICY "Teachers can view global and own custom stories"
  ON public.stories FOR SELECT
  USING (
    (is_global = true AND is_active = true) OR
    (teacher_id = auth.uid() AND is_custom = true)
  );

CREATE POLICY "Teachers can create custom stories"
  ON public.stories FOR INSERT
  WITH CHECK (
    teacher_id = auth.uid() AND is_custom = true AND is_global = false
  );

CREATE POLICY "Teachers can update their own custom stories"
  ON public.stories FOR UPDATE
  USING (teacher_id = auth.uid() AND is_custom = true)
  WITH CHECK (teacher_id = auth.uid() AND is_custom = true);

CREATE POLICY "Teachers can delete their own custom stories"
  ON public.stories FOR DELETE
  USING (teacher_id = auth.uid() AND is_custom = true);

CREATE POLICY "Admins can manage global stories"
  ON public.stories FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- ============================================
-- 4. STUDENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  section TEXT,
  age INTEGER,
  external_id TEXT NOT NULL UNIQUE,
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Teachers can view their own students" ON public.students;
DROP POLICY IF EXISTS "Teachers can create their own students" ON public.students;
DROP POLICY IF EXISTS "Teachers can update their own students" ON public.students;
DROP POLICY IF EXISTS "Teachers can delete their own students" ON public.students;
DROP POLICY IF EXISTS "Admins can view all students" ON public.students;

-- RLS Policies
CREATE POLICY "Teachers can view their own students" 
  ON public.students FOR SELECT 
  USING (teacher_id = auth.uid() AND is_deleted = false);

CREATE POLICY "Teachers can create their own students" 
  ON public.students FOR INSERT 
  WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can update their own students" 
  ON public.students FOR UPDATE 
  USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can delete their own students" 
  ON public.students FOR UPDATE 
  USING (teacher_id = auth.uid());

CREATE POLICY "Admins can view all students"
  ON public.students FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- ============================================
-- 5. ASSESSMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  accuracy DECIMAL NOT NULL,
  wpm INTEGER NOT NULL,
  word_analysis JSONB NOT NULL,
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add index
CREATE INDEX IF NOT EXISTS idx_assessments_created_at ON public.assessments(created_at DESC);

-- Enable RLS
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Teachers can view their students' assessments" ON public.assessments;
DROP POLICY IF EXISTS "Teachers can create assessments for their students" ON public.assessments;
DROP POLICY IF EXISTS "Admins can view all assessments" ON public.assessments;

-- RLS Policies
CREATE POLICY "Teachers can view their students' assessments"
  ON public.assessments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.students
      WHERE students.id = assessments.student_id
      AND students.teacher_id = auth.uid()
    )
  );

CREATE POLICY "Teachers can create assessments for their students"
  ON public.assessments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.students
      WHERE students.id = assessments.student_id
      AND students.teacher_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all assessments"
  ON public.assessments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- ============================================
-- 6. SYSTEM LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.system_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  user_email TEXT,
  event_type TEXT NOT NULL,
  description TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_system_logs_user ON public.system_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_system_logs_event_type ON public.system_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_system_logs_created ON public.system_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can view all logs" ON public.system_logs;
DROP POLICY IF EXISTS "System can insert logs" ON public.system_logs;

-- RLS Policies
CREATE POLICY "Admins can view all logs"
  ON public.system_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "System can insert logs"
  ON public.system_logs FOR INSERT
  WITH CHECK (true);

-- ============================================
-- 7. PREFERENCES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.preferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  grade_sections JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add index
CREATE INDEX IF NOT EXISTS idx_preferences_teacher ON public.preferences(teacher_id);

-- Enable RLS
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Teachers can view their own preferences" ON public.preferences;
DROP POLICY IF EXISTS "Teachers can insert their own preferences" ON public.preferences;
DROP POLICY IF EXISTS "Teachers can update their own preferences" ON public.preferences;

-- RLS Policies
CREATE POLICY "Teachers can view their own preferences"
  ON public.preferences FOR SELECT
  USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can insert their own preferences"
  ON public.preferences FOR INSERT
  WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can update their own preferences"
  ON public.preferences FOR UPDATE
  USING (teacher_id = auth.uid());

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_preferences_updated_at ON public.preferences;
CREATE TRIGGER update_preferences_updated_at
  BEFORE UPDATE ON public.preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 8. CREATE ROLE INDEX
-- ============================================
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ============================================
-- 9. ENABLE REALTIME (if not already enabled)
-- ============================================
-- Note: This may fail if already added, which is fine
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.assessments;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- 10. INSERT SAMPLE DATA
-- ============================================

-- Sample global story
INSERT INTO public.stories (title, content, grade_level, language, word_count, is_active, is_global, is_custom)
VALUES (
  'The Little Red Hen',
  'Once upon a time, there was a little red hen who lived on a farm. She found some wheat seeds and asked her friends to help plant them. "Not I," said the cat. "Not I," said the dog. "Not I," said the pig. So the little red hen planted the seeds herself.',
  'Grade 1',
  'English',
  50,
  true,
  true,
  false
)
ON CONFLICT DO NOTHING;

-- ============================================
-- SETUP COMPLETE!
-- ============================================
