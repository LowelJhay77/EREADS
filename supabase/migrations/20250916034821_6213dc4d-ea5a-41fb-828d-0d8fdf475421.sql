-- Create students table with proper teacher isolation
CREATE TABLE public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  student_id TEXT NOT NULL UNIQUE,
  year_level TEXT NOT NULL,
  section TEXT,
  age INTEGER,
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Create policies for teacher access only
CREATE POLICY "Teachers can view their own students" 
ON public.students 
FOR SELECT 
USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can create their own students" 
ON public.students 
FOR INSERT 
WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can update their own students" 
ON public.students 
FOR UPDATE 
USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can delete their own students" 
ON public.students 
FOR DELETE 
USING (teacher_id = auth.uid());

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_students_updated_at
BEFORE UPDATE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();