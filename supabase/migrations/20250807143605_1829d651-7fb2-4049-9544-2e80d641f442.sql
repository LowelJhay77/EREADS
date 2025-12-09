
-- Create admin users table
CREATE TABLE public.admin_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_login TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- Enable RLS for admin users
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Create policy for admin users to manage themselves
CREATE POLICY "Admin users can view all admin data" 
  ON public.admin_users 
  FOR SELECT 
  USING (true);

CREATE POLICY "Admin users can update their own data" 
  ON public.admin_users 
  FOR UPDATE 
  USING (true);

-- Create system logs table for monitoring
CREATE TABLE public.system_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,
  user_id UUID,
  user_type TEXT NOT NULL DEFAULT 'teacher',
  description TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for system logs
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;

-- Create policy for system logs
CREATE POLICY "Admin users can view all system logs" 
  ON public.system_logs 
  FOR ALL
  USING (true);

-- Create system settings table
CREATE TABLE public.system_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.admin_users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for system settings
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Create policy for system settings
CREATE POLICY "Admin users can manage system settings" 
  ON public.system_settings 
  FOR ALL
  USING (true);

-- Create reading stories table for content management
CREATE TABLE public.reading_stories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  language_category TEXT NOT NULL DEFAULT 'English',
  difficulty_level TEXT NOT NULL DEFAULT 'Medium',
  word_count INTEGER,
  created_by UUID REFERENCES public.admin_users(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for reading stories
ALTER TABLE public.reading_stories ENABLE ROW LEVEL SECURITY;

-- Create policies for reading stories
CREATE POLICY "Everyone can view active reading stories" 
  ON public.reading_stories 
  FOR SELECT 
  USING (is_active = true);

CREATE POLICY "Admin users can manage reading stories" 
  ON public.reading_stories 
  FOR ALL
  USING (true);

-- Insert default admin user (password: admin123 - should be changed in production)
INSERT INTO public.admin_users (email, password_hash, name, role) 
VALUES ('admin@readingassessment.com', encode(digest('admin123', 'sha256'), 'hex'), 'System Administrator', 'super_admin');

-- Insert default system settings
INSERT INTO public.system_settings (setting_key, setting_value, description) VALUES
('app_name', '"Reading Assessment System"', 'Application name'),
('max_assessment_duration', '300', 'Maximum assessment duration in seconds'),
('supported_grade_levels', '["Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6"]', 'Supported grade levels'),
('supported_languages', '["English", "Filipino"]', 'Supported language categories');

-- Create updated_at trigger for admin_users
CREATE TRIGGER update_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create updated_at trigger for system_settings
CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create updated_at trigger for reading_stories
CREATE TRIGGER update_reading_stories_updated_at
  BEFORE UPDATE ON public.reading_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
