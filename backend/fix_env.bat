@echo off
echo ========================================
echo Quick Supabase Credentials Fix
echo ========================================
echo.

echo Opening Supabase Dashboard in your browser...
start https://supabase.com/dashboard

echo.
echo Please do the following:
echo 1. Copy your Project URL from Settings ^> API
echo 2. Copy your anon/public key from Settings ^> API  
echo 3. Replace the placeholder values in .env file
echo.

echo Opening .env file for editing...
notepad .env

echo.
echo After saving the file, press any key to verify...
pause >nul

python check_env.py

pause







