-- Fix Row Level Security Policies for SynthGen
-- This allows the backend to insert/update/delete data

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Allow all operations on chat_history" ON chat_history;
DROP POLICY IF EXISTS "Allow all operations on dataset_uploads" ON dataset_uploads;
DROP POLICY IF EXISTS "Allow all operations on generation_jobs" ON generation_jobs;
DROP POLICY IF EXISTS "Allow all operations on session_contexts" ON session_contexts;

-- Create permissive policies that allow all operations
CREATE POLICY "Enable all for chat_history" 
ON chat_history 
FOR ALL 
TO public
USING (true) 
WITH CHECK (true);

CREATE POLICY "Enable all for dataset_uploads" 
ON dataset_uploads 
FOR ALL 
TO public
USING (true) 
WITH CHECK (true);

CREATE POLICY "Enable all for generation_jobs" 
ON generation_jobs 
FOR ALL 
TO public
USING (true) 
WITH CHECK (true);

CREATE POLICY "Enable all for session_contexts" 
ON session_contexts 
FOR ALL 
TO public
USING (true) 
WITH CHECK (true);
