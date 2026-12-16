---
name: jass-check
description: Validate map/war3map.j with pjass (syntax, types, optional +shadow/+filter checks) and audit edited JASS functions for uninitialized locals, handle leaks, and GetLocalPlayer() desync risks. Use after editing war3map.j or when debugging JASS compile/runtime errors.
---

# JASS Validation & Audit (`jass-check`)

Run this workflow after editing `map/war3map.j` or when diagnosing JASS compile errors, thread crashes, leaks, or desyncs.

## 1. Locate Local `pjass` and Headers

Check standard locations on this machine first, then fall back to paths listed in `map/*AssembleMap.bat`:

- Primary (this machine, from `map/[PinkieWork]AssembleMap.bat`):
  - `pjass`: `C:\pjass.exe`
  - `common.j`: `C:\common.j` (includes UjAPI natives)
  - `Blizzard.j`: `C:\Blizzard.j`
- Fallbacks (other contributor machines):
  - `C:\Users\Maksim\Downloads\{pjass.exe,common.j,Blizzard.j}`
  - `C:\Games\Jass New Gen Pack Rebuild\jasshelper\{pjass.exe,common.j,Blizzard.j}`
  - `E:\Games\Jass New Gen Pack Rebuild\jasshelper\{pjass.exe,common.j,Blizzard.j}`

## 2. Run Syntax & Semantic Validation

Run standard `pjass` from the workspace root (`c:\Choice\ChoiceBattleVadik\Choice-Battle`):

```powershell
& "C:\pjass.exe" "C:\common.j" "C:\Blizzard.j" "map\war3map.j"
```

- Exit code `0` means `war3map.j` parses cleanly with no syntax or type errors.
- If `pjass` prints errors, inspect only the reported line numbers (`±20` lines) with `read_file`.

## 3. Optional Strict Checks (`+shadow`, `+filter`)

To detect variable shadowing or invalid `Filter` code usage:

```powershell
& "C:\pjass.exe" +shadow +filter "C:\common.j" "C:\Blizzard.j" "map\war3map.j" | Select-Object -First 80
```

When fixing legacy maps, prioritize errors in the functions you modified (`git diff map/war3map.j`) unless the user asks for a full-map cleanup.

## 4. Static Audit on Modified Functions

Review the `git diff` of `map/war3map.j` against these four checks:

1. **Local placement**: No `local` declarations after any `set`, `call`, `if`, `loop`, or `return`.
2. **Uninitialized locals**: Every `local` is assigned on all control-flow paths before being read (including inside `if`/`elseif`/`else` branches).
3. **Handle leaks**: Every local handle (`unit`, `group`, `location`, `timer`, `effect`, `trigger`, `boolexpr`, `force`, `rect`, `image`, etc.) is nulled before every `return` path, and temporary objects are destroyed.
4. **Desync safety**: Any `GetLocalPlayer()` block avoids creating/destroying synced handles, calling RNG (`GetRandomInt`/`GetRandomReal`), mutating synced gameplay state, or changing synced execution flow.
5. **`if / elseif / else` nesting limit**: JASS has a parser/nesting limit on `if / elseif / else` chains (each `elseif` nests deeper). Never let an `elseif` chain grow unbounded — split long chains (every ~20–25 branches) by closing `endif` and starting a fresh `if ... endif` block.

## 5. Checking UjAPI Native Signatures

Never guess a UjAPI native signature. Search `C:\common.j` directly:

```powershell
Select-String -Path "C:\common.j" -Pattern "native\s+\w*Image\w*" | Select-Object -First 30
```
