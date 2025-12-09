-- Create preferences table for teacher settings
CREATE TABLE IF NOT EXISTS public.preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  grade_sections JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add teacher_id to stories table (for teacher-created stories)
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS teacher_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false;

-- Update existing stories to be system stories (not custom)
UPDATE public.stories SET is_custom = false WHERE teacher_id IS NULL;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_preferences_teacher ON public.preferences(teacher_id);
CREATE INDEX IF NOT EXISTS idx_stories_teacher ON public.stories(teacher_id);
CREATE INDEX IF NOT EXISTS idx_stories_custom ON public.stories(is_custom);

-- Enable Row Level Security
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;

-- Preferences policies: Teachers can only access their own preferences
CREATE POLICY "Teachers can view their own preferences"
  ON public.preferences
  FOR SELECT
  USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can insert their own preferences"
  ON public.preferences
  FOR INSERT
  WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can update their own preferences"
  ON public.preferences
  FOR UPDATE
  USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());

-- Update stories policies to allow teachers to manage their own stories
CREATE POLICY "Teachers can view their own custom stories"
  ON public.stories
  FOR SELECT
  USING (
    (is_custom = false AND is_active = true) OR -- System stories
    (teacher_id = auth.uid()) -- Own custom stories
  );

CREATE POLICY "Teachers can create custom stories"
  ON public.stories
  FOR INSERT
  WITH CHECK (
    teacher_id = auth.uid() AND is_custom = true
  );

CREATE POLICY "Teachers can update their own custom stories"
  ON public.stories
  FOR UPDATE
  USING (teacher_id = auth.uid() AND is_custom = true)
  WITH CHECK (teacher_id = auth.uid() AND is_custom = true);

CREATE POLICY "Teachers can delete their own custom stories"
  ON public.stories
  FOR DELETE
  USING (teacher_id = auth.uid() AND is_custom = true);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to auto-update updated_at
CREATE TRIGGER update_preferences_updated_at
  BEFORE UPDATE ON public.preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
