-- Add transcribed_text column to assessments table for debugging
-- This stores the raw transcription from AssemblyAI for troubleshooting and analysis

ALTER TABLE public.assessments
ADD COLUMN IF NOT EXISTS transcribed_text TEXT;

-- Add comment to explain the column's purpose
COMMENT ON COLUMN public.assessments.transcribed_text IS 'Raw transcription from AssemblyAI for debugging and analysis purposes';
