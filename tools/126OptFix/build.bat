@echo off
setlocal enabledelayedexpansion

REM =========================================================================
REM Build script for 126OptFix.mix v3.1 (32-bit x86 DLL, pure C++20)
REM   - Zero UCRT dependency (msvcrt.dll only, Win7 SP0 through Win11)
REM   - Compiles src/*.cpp and src/modules/*.cpp via zig c++
REM =========================================================================
if "%ZIG%"=="" set "ZIG=C:\Users\Maxim\.gemini\antigravity\brain\3e5f7170-94f6-43b8-a613-98de987aba51\scratch\zig_bin\zig-x86_64-windows-0.17.1\zig.exe"
if "%LIBJPEG_DIR%"=="" set "LIBJPEG_DIR=C:\libjpeg-turbo-gcc"

if not exist "%ZIG%" (
    echo [ERROR] zig.exe not found at: %ZIG%
    exit /b 1
)
if not exist "%LIBJPEG_DIR%\lib\libjpeg.a" (
    echo [ERROR] 32-bit libjpeg.a not found at: %LIBJPEG_DIR%\lib\libjpeg.a
    exit /b 1
)

if exist obj rmdir /s /q obj
mkdir obj

echo Generating msvcrt.dll import library (zero-UCRT for Win7 SP0+)...
"%ZIG%" dlltool -m i386 -d msvcrt.def -l obj\libmsvcrt.a
if errorlevel 1 exit /b 1

set "CXXFLAGS=-target x86-windows-gnu -O2 -c -std=c++20 -fno-exceptions -fno-rtti -fno-stack-protector -mno-stack-arg-probe -U_UCRT -D__USE_MINGW_ANSI_STDIO=0 -Wall -Wextra -Isrc -I%LIBJPEG_DIR%\include"
set "OBJS="

for %%F in (src\*.cpp src\modules\*.cpp) do (
    echo Compiling %%F...
    "%ZIG%" c++ %CXXFLAGS% -o obj\%%~nF.obj "%%F"
    if errorlevel 1 (
        echo [ERROR] Compile failed: %%F
        exit /b 1
    )
    set "OBJS=!OBJS! obj\%%~nF.obj"
)

echo Linking 126OptFix.mix...
"%ZIG%" cc -target x86-windows-gnu -shared -s -nostdlib "-Wl,-e,DllMain@12" -o 126OptFix.mix ^
    !OBJS! "%LIBJPEG_DIR%\lib\libjpeg.a" obj\libmsvcrt.a -lkernel32 -luser32 -lole32 -lpsapi

if errorlevel 1 (
    echo [ERROR] Link failed!
    exit /b 1
)

echo [OK] Built 126OptFix.mix v3.1 cleanly (pure C++20, zero UCRT).
endlocal
