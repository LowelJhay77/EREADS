-- Create stories table
CREATE TABLE IF NOT EXISTS public.stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  language TEXT NOT NULL,
  word_count INTEGER NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create assessments table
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

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_stories_language_grade ON public.stories(language, grade_level);
CREATE INDEX IF NOT EXISTS idx_stories_active ON public.stories(is_active);
CREATE INDEX IF NOT EXISTS idx_assessments_student ON public.assessments(student_id);
CREATE INDEX IF NOT EXISTS idx_assessments_story ON public.assessments(story_id);
CREATE INDEX IF NOT EXISTS idx_assessments_created ON public.assessments(created_at DESC);

-- Insert sample stories for testing
INSERT INTO public.stories (title, content, grade_level, language, word_count) VALUES
('The Quick Brown Fox', 'The quick brown fox jumps over the lazy dog. This is a test story for reading assessment.', '1', 'English', 17),
('Ang Mabilis na Pusa', 'Ang mabilis na pusa ay tumalon sa ibabaw ng tamad na aso. Ito ay isang kuwento para sa pagbasa.', '1', 'Filipino', 18),
('The Little Red Hen', 'Once upon a time there was a little red hen who lived on a farm. She found some wheat seeds and decided to plant them.', '2', 'English', 26),
('Si Maria at ang Bulaklak', 'Si Maria ay may magandang bulaklak sa kanyang hardin. Araw-araw ay dinidilig niya ito ng tubig.', '2', 'Filipino', 16);

-- Enable Row Level Security
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

-- Stories policies: Teachers can read all active stories
CREATE POLICY "Teachers can view active stories"
  ON public.stories
  FOR SELECT
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'teacher'
    )
  );

-- Assessments policies: Teachers can only access their own students' assessments
CREATE POLICY "Teachers can view their students' assessments"
  ON public.assessments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.students
      WHERE students.id = assessments.student_id
      AND students.teacher_id = auth.uid()
    )
  );

CREATE POLICY "Teachers can create assessments for their students"
  ON public.assessments
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.students
      WHERE students.id = assessments.student_id
      AND students.teacher_id = auth.uid()
    )
  );

-- Admin policies: Admins can manage stories
CREATE POLICY "Admins can manage stories"
  ON public.stories
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can view all assessments"
  ON public.assessments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );
