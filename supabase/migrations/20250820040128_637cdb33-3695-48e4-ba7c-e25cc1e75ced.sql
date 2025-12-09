-- Fix RLS policies for teachers table to allow inserts during user creation
-- and check current teacher records

-- First check existing teacher records
SELECT id, name, email, passcode_hash, created_at 
FROM teachers 
ORDER BY created_at DESC 
LIMIT 5;

-- Update RLS policy to allow inserts for authenticated users
DROP POLICY IF EXISTS "Teachers can insert their own data" ON teachers;
CREATE POLICY "Teachers can insert their own data" 
ON teachers 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = id);

-- Also ensure the trigger can work by temporarily allowing service role access
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;