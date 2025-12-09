-- Fix function search path security warnings by setting search_path to 'public'
CREATE OR REPLACE FUNCTION public.hash_passcode(passcode text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER 
SET search_path = 'public'
AS $$
BEGIN
  -- Use SHA-256 hashing for passcode security
  RETURN encode(digest(passcode, 'sha256'), 'hex');
END;
$$;