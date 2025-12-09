-- Fix Missing Schema Issues Migration
-- This migration addresses the two failing tests:
-- 1. Missing 'student_id' column in students table
-- 2. Missing 'user_preferences' table

-- First, check if student_id column exists and add it if missing
DO $$ 
BEGIN
    -- Add student_id column to students table if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'students' 
        AND column_name = 'student_id'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.students ADD COLUMN student_id TEXT;
        
        -- Create a unique index on student_id
        CREATE UNIQUE INDEX IF NOT EXISTS students_student_id_unique 
        ON public.students(student_id) 
        WHERE student_id IS NOT NULL;
        
        -- Update existing records with generated student IDs
        UPDATE public.students 
        SET student_id = 'STU-' || LPAD(id::text, 6, '0')
        WHERE student_id IS NULL;
        
        -- Make student_id NOT NULL after populating existing records
        ALTER TABLE public.students ALTER COLUMN student_id SET NOT NULL;
    END IF;
END $$;

-- Create user_preferences table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_preferences (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- UI Preferences
    theme TEXT DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'auto')),
    language TEXT DEFAULT 'en' CHECK (language IN ('en', 'fil', 'es')),
    font_size TEXT DEFAULT 'medium' CHECK (font_size IN ('small', 'medium', 'large')),
    
    -- Assessment Preferences
    default_grade_level TEXT,
    default_section TEXT,
    auto_save_assessments BOOLEAN DEFAULT true,
    show_accuracy_during_assessment BOOLEAN DEFAULT false,
    
    -- Notification Preferences
    email_notifications BOOLEAN DEFAULT true,
    assessment_reminders BOOLEAN DEFAULT true,
    student_progress_alerts BOOLEAN DEFAULT true,
    
    -- Export Preferences
    default_export_format TEXT DEFAULT 'csv' CHECK (default_export_format IN ('csv', 'pdf', 'xlsx')),
    include_student_photos_in_export BOOLEAN DEFAULT false,
    
    -- Privacy Preferences
    share_anonymous_usage_data BOOLEAN DEFAULT false,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Ensure one preference record per user
    UNIQUE(user_id)
);

-- Enable RLS on user_preferences
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_preferences
CREATE POLICY "Users can view their own preferences" 
ON public.user_preferences FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own preferences" 
ON public.user_preferences FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own preferences" 
ON public.user_preferences FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own preferences" 
ON public.user_preferences FOR DELETE 
USING (auth.uid() = user_id);

-- Create function to automatically create default preferences for new users
CREATE OR REPLACE FUNCTION public.create_default_user_preferences()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically create preferences for new users
DROP TRIGGER IF EXISTS create_user_preferences_trigger ON auth.users;
CREATE TRIGGER create_user_preferences_trigger
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.create_default_user_preferences();

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_user_preferences_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_user_preferences_updated_at_trigger
    BEFORE UPDATE ON public.user_preferences
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_preferences_updated_at();

-- Create default preferences for existing users who don't have them
INSERT INTO public.user_preferences (user_id)
SELECT id FROM auth.users
WHERE id NOT IN (SELECT user_id FROM public.user_preferences)
ON CONFLICT (user_id) DO NOTHING;

-- Add helpful comments
COMMENT ON TABLE public.user_preferences IS 'Stores user-specific application preferences and settings';
COMMENT ON COLUMN public.user_preferences.user_id IS 'References the auth.users table';
COMMENT ON COLUMN public.user_preferences.theme IS 'UI theme preference: light, dark, or auto';
COMMENT ON COLUMN public.user_preferences.language IS 'Preferred language: en (English), fil (Filipino), es (Spanish)';
COMMENT ON COLUMN public.user_preferences.font_size IS 'UI font size preference';
COMMENT ON COLUMN public.user_preferences.default_grade_level IS 'Default grade level for new students';
COMMENT ON COLUMN public.user_preferences.auto_save_assessments IS 'Whether to automatically save assessment progress';
COMMENT ON COLUMN public.students.student_id IS 'Unique student identifier for display and reference';

-- Grant necessary permissions
GRANT ALL ON public.user_preferences TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;