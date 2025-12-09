-- Create table for storing OTP codes
CREATE TABLE IF NOT EXISTS public.password_reset_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.password_reset_codes ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public access (since users aren't authenticated yet)
CREATE POLICY "Allow public access to password reset codes" 
ON public.password_reset_codes 
FOR ALL 
USING (true);

-- Add index for faster lookups
CREATE INDEX idx_password_reset_codes_email_code ON public.password_reset_codes(email, code);
CREATE INDEX idx_password_reset_codes_expires_at ON public.password_reset_codes(expires_at);