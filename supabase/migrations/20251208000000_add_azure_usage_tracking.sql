-- ============================================
-- Azure API Usage Tracking Migration
-- ============================================
-- This migration adds a table to track Azure Speech Service API usage
-- for cost monitoring and analytics purposes.
--
-- Features:
-- - Track each API call with duration and cost
-- - Store assessment metadata for analysis
-- - Enable cost monitoring dashboard
-- - Support usage alerts and quota management

-- Create azure_api_usage table
CREATE TABLE IF NOT EXISTS public.azure_api_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Assessment tracking
  assessment_id UUID REFERENCES public.assessments(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- API call details
  audio_duration_seconds DECIMAL(10, 2) NOT NULL,
  processing_time_ms INTEGER NOT NULL,
  
  -- Cost calculation
  estimated_cost_usd DECIMAL(10, 6) NOT NULL,
  
  -- API response details
  success BOOLEAN NOT NULL DEFAULT true,
  error_message TEXT,
  
  -- Azure scores (for analytics)
  pronunciation_score DECIMAL(5, 2),
  fluency_score DECIMAL(5, 2),
  completeness_score DECIMAL(5, 2),
  accuracy_percentage DECIMAL(5, 2),
  
  -- Metadata
  azure_region TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_azure_usage_user ON public.azure_api_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_azure_usage_assessment ON public.azure_api_usage(assessment_id);
CREATE INDEX IF NOT EXISTS idx_azure_usage_created ON public.azure_api_usage(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_azure_usage_success ON public.azure_api_usage(success);

-- Enable RLS
ALTER TABLE public.azure_api_usage ENABLE ROW LEVEL SECURITY;

-- Create policy for admin users to view all usage data
CREATE POLICY "Admin users can view all Azure usage data" 
  ON public.azure_api_usage 
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Create policy for users to view their own usage data
CREATE POLICY "Users can view their own Azure usage data" 
  ON public.azure_api_usage 
  FOR SELECT
  USING (user_id = auth.uid());

-- Grant permissions
GRANT SELECT ON public.azure_api_usage TO authenticated;
GRANT INSERT ON public.azure_api_usage TO service_role;

-- Add comment
COMMENT ON TABLE public.azure_api_usage IS 'Tracks Azure Speech Service API usage for cost monitoring and analytics';
