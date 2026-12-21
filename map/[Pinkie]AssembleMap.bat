call "C:\Users\Maksim\Downloads\pjass.exe" "C:\Users\Maksim\Downloads\common.j" "C:\Users\Maksim\Downloads\Blizzard.j" war3map.j
if errorlevel 1 exit /b 1
if /i "%~1"=="beta1" goto :beta
if /i "%~1"=="beta2" goto :beta
if /i "%~1"=="beta3" goto :beta
"C:\Users\Maksim\Downloads\w3x2lni_enUS_v2.7.2\w2l.exe" slk "C:\Games\Choice\images\Choice-Battle" "C:\Program Files (x86)\Warcraft III\Maps\Download\Choice_Battle_3_10_1.w3x"
"C:\Users\Maksim\Downloads\w3x2lni_enUS_v2.7.2\w2l.exe" slk "C:\Games\Choice\images\Choice-Battle" "C:\Games\Choice\Choice_Battle_3_10_1.w3x"
pause
exit /b

:beta
setlocal
set "beta=Choice_Battle_3_10_1_Beta1.w3x"
if /i "%~1"=="beta2" set "beta=Choice_Battle_3_10_1_Beta2.w3x"
if /i "%~1"=="beta3" set "beta=Choice_Battle_3_10_1_Beta3.w3x"
"C:\Users\Maksim\Downloads\w3x2lni_enUS_v2.7.2\w2l.exe" slk "C:\Games\Choice\images\Choice-Battle" "C:\Games\Choice\%beta%"
if errorlevel 1 exit /b 1
copy /y "C:\Games\Choice\%beta%" "C:\Program Files (x86)\Warcraft III\Maps\Download\%beta%"
exit /b %errorlevel%
