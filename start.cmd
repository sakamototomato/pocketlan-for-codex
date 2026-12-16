@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "HOME_PC_CODEX="
for %%C in (codex.exe) do set "HOME_PC_CODEX=%%~$PATH:C"
if not defined HOME_PC_CODEX if exist "%USERPROFILE%\.local\bin\codex.exe" set "HOME_PC_CODEX=%USERPROFILE%\.local\bin\codex.exe"
if not defined HOME_PC_CODEX for %%C in (codex.cmd) do for %%F in ("%%~$PATH:C") do if exist "%%~dpFnode_modules\@openai\codex\bin\codex.js" set "HOME_PC_CODEX=%%~dpFnode_modules\@openai\codex\bin\codex.js"
if not defined HOME_PC_CODEX if exist "%APPDATA%\npm\node_modules\@openai\codex\bin\codex.js" set "HOME_PC_CODEX=%APPDATA%\npm\node_modules\@openai\codex\bin\codex.js"
if not defined HOME_PC_CODEX exit /b 1
set "osarch=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "osarch=%PROCESSOR_ARCHITEW6432%"
if /i "%osarch%"=="AMD64" goto x64
if /i "%osarch%"=="ARM64" goto arm64
echo This release requires 64-bit Windows on Intel/AMD or ARM.
goto failed
:x64
set "arch=x64"
set "ziphash=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366"
set "nodehash=f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825"
goto setup
:arm64
set "arch=arm64"
set "ziphash=05f458a6f16a9f035b1ee8e007416892b081fc3e3ce89f8f60feba99a8efae61"
set "nodehash=9f698fb1ce34f5441dda74f36bc1cc3a8ccc0b602117db17fc6c96544d6ed0ac"
:setup
set "usableNode="
set "localNode="
for %%N in (node.exe) do set "localNode=%%~$PATH:N"
if defined localNode call :probe
if defined usableNode goto local
set "localNode=%ProgramW6432%\nodejs\node.exe"
if exist "%localNode%" call :probe
if defined usableNode goto local
set "localNode=%ProgramFiles%\nodejs\node.exe"
if exist "%localNode%" call :probe
if defined usableNode goto local
set "distribution=node-v22.24.0-win-%arch%"
set "runtimeRoot=%LOCALAPPDATA%\HomePcAgent\runtimes"
set "runtime=%runtimeRoot%\%distribution%"
set "systemTools=%SystemRoot%\System32"
if exist "%SystemRoot%\Sysnative\cmd.exe" set "systemTools=%SystemRoot%\Sysnative"
"%systemTools%\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue';" ^
  "$exe=Join-Path $env:runtime 'node.exe'; if ((Test-Path -LiteralPath $exe) -and (Get-FileHash -LiteralPath $exe).Hash -eq $env:nodehash -and (Test-Path -LiteralPath (Join-Path $env:runtime 'node_modules\npm\bin\npm-cli.js'))) { exit 0 };" ^
  "$stage=Join-Path $env:runtimeRoot ([guid]::NewGuid().ToString('N')); [void][IO.Directory]::CreateDirectory($stage);" ^
  "try { $zip=Join-Path $stage 'node.zip'; Write-Host ('Downloading Node.js for Windows '+$env:arch+' ...');" ^
  "& (Join-Path $env:systemTools 'curl.exe') --fail --location --retry 2 --connect-timeout 20 --max-time 600 --output $zip ('https://nodejs.org/dist/v22.24.0/'+$env:distribution+'.zip'); if ($LASTEXITCODE) {throw 'Node.js download failed. Check your internet connection and run start.cmd again.'};" ^
  "if ((Get-FileHash -LiteralPath $zip).Hash -ne $env:ziphash) { throw 'Node.js archive checksum mismatch' };" ^
  "& (Join-Path $env:systemTools 'tar.exe') -xf $zip -C $stage; if ($LASTEXITCODE) {throw 'Cannot extract Node.js'};" ^
  "try { [IO.Directory]::Move((Join-Path $stage $env:distribution),$env:runtime) } catch { if (!(Test-Path -LiteralPath $exe) -or (Get-FileHash -LiteralPath $exe).Hash -ne $env:nodehash) {throw} }" ^
  "} finally { [IO.Directory]::Delete($stage,$true) }"
if errorlevel 1 goto failed
set "PATH=%runtime%;%PATH%"
set "usableNode=%runtime%\node.exe"
:local
echo Using Node.js: "%usableNode%"
"%usableNode%" "%~dp0server.mjs"
if not errorlevel 1 exit /b 0
:failed
echo Press any key to close this window.
pause >nul
exit /b 1
:probe
"%localNode%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 && process.arch === process.env.arch ? 0 : 1)" >nul 2>nul
if not errorlevel 1 set "usableNode=%localNode%"
exit /b
