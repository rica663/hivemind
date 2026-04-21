@echo off
for /f "tokens=2*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path') do set "PATH=%%B"
for /f "tokens=2*" %%A in ('reg query "HKCU\Environment" /v Path') do set "PATH=%PATH%;%%B"
echo Path Refreshed.
call npm run build
echo Build Complete.
opencode
opencode master-status
