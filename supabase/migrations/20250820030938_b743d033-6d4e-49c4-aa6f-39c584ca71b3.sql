-- Add passcode field to teachers table
ALTER TABLE public.teachers 
ADD COLUMN passcode_hash text;

-- Create function to hash passcode (using SHA-256 for simplicity)
CREATE OR REPLACE FUNCTION public.hash_passcode(passcode text)
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  -- Use SHA-256 hashing for passcode security
  RETURN encode(digest(passcode, 'sha256'), 'hex');
END;
$$;

-- Update the handle_auth_user_confirmed function to include passcode
CREATE OR REPLACE FUNCTION public.handle_auth_user_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Only create teacher record if the user is confirmed and doesn't already exist
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    BEGIN
      -- Extract name and passcode from user metadata
      INSERT INTO public.teachers (
        id,
        name, 
        email,
        password_hash,
        passcode_hash
      ) 
      VALUES (
        NEW.id,
        COALESCE(
          NEW.raw_user_meta_data->>'full_name',
          NEW.raw_user_meta_data->>'name',
          split_part(NEW.email, '@', 1)
        ),
        NEW.email,
        'confirmed_via_email', -- placeholder since password is managed by auth
        CASE 
          WHEN NEW.raw_user_meta_data->>'passcode' IS NOT NULL 
          THEN hash_passcode(NEW.raw_user_meta_data->>'passcode')
          ELSE NULL
        END
      )
      ON CONFLICT (id) DO UPDATE SET
        passcode_hash = CASE 
          WHEN NEW.raw_user_meta_data->>'passcode' IS NOT NULL 
          THEN hash_passcode(NEW.raw_user_meta_data->>'passcode')
          ELSE EXCLUDED.passcode_hash
        END;
      
      -- Log successful teacher creation
      RAISE LOG 'Successfully created teacher record for user: %', NEW.email;
      
    EXCEPTION WHEN OTHERS THEN
      -- Log any errors but don't fail the auth process
      RAISE LOG 'Failed to create teacher record for user %: %', NEW.email, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
END;
$$;