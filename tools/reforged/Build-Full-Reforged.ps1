param(
    [string] $GameDirectory = 'C:/Program Files (x86)/Warcraft III',
    [string] $W2LDirectory = "$env:USERPROFILE/Downloads/w3x2lni_enUS_v2.7.2",
    [string] $Diagnostics = (Join-Path $PSScriptRoot '../../../Choice-Battle-Reforged-3.0-Alpha/Full-Diagnostics/branch'),
    [string] $Output = (Join-Path $PSScriptRoot '../../../../Choice_Battle_3_8_5_Reforged_3_0_Full.w3x')
)
$ErrorActionPreference = 'Stop'
$lni = Join-Path $PSScriptRoot '../..'
$null = New-Item -ItemType Directory -Path $Diagnostics -Force

& (Join-Path $W2LDirectory 'bin/w3x2lni-lua.exe') (Join-Path $PSScriptRoot 'Extract-Reforged-Headers.lua') $W2LDirectory $GameDirectory $Diagnostics
if ($LASTEXITCODE -ne 0) { throw 'Reforged header extraction failed.' }

$log = Join-Path $Diagnostics 'pjass.log'
& (Join-Path $GameDirectory '_retail_/x86_64/JassHelper/pjass.exe') (Join-Path $Diagnostics 'Common.j') (Join-Path $Diagnostics 'Blizzard.j') (Join-Path $lni 'map/war3map.j') > $log
if ($LASTEXITCODE -ne 0) { throw "Full map JASS validation failed. See $log" }

& (Join-Path $W2LDirectory 'w2l.exe') obj $lni ([IO.Path]::GetFullPath($Output))
if ($LASTEXITCODE -ne 0) { throw 'W3X packaging failed.' }
