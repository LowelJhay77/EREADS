-- Drop the custom password_reset_otps table since we're using Supabase native OTP
DROP TABLE IF EXISTS public.password_reset_otps;