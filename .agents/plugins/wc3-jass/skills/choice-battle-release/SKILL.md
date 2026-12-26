---
name: choice-battle-release
description: "Prepare and ship Choice Battle releases: player-facing RU+EN changelogs (stripped of internal function/rawcode details), pre-release pjass/audit/build checks, copying changelogs to C:\\Games\\Choice (or C:\\Choice), and bumping the map version across all 7 repository files. Use when preparing a release, writing changelogs, or bumping the version."
---

# Choice Battle Release & Versioning (`choice-battle-release`)

Use this workflow when finalizing a Choice Battle patch, generating RU+EN changelogs, building the release `.w3x`, or bumping the version for the next cycle.

## 1. Player-Facing Changelog Rules

Changelogs are written for players in `changelog/Changelog_<ver>_RU.txt` and `changelog/Changelog_<ver>_EN.txt`, and mirrored to `C:\Games\Choice\` (home) or `C:\Choice\` (work).

- **Structure**:
  1. `@here`
  2. `<version>` (e.g. `3.9.1`)
  3. General notes (map loading, judges/modes, UI, global bugfixes — **no hero-specific items here**)
  4. `**Heroes**` — **MUST be sorted strictly A–Z** by hero name (all hero-specific fixes/changes belong here, never in general notes)
  5. `**Items**` — **MUST be sorted strictly A–Z** by item name (if any)
- **Pre-sync check**: before saving or copying, verify every hero under `**Heroes**` and every item under `**Items**` is in strict alphabetical order (`A → Z`), and format hero ability changes with the hotkey on its own bold line (`**Q**` / `**D / D2**` / `**T**`) followed by `- ...` bullets underneath.
- **No technical internals**: never mention JASS function names (`LANG_LoadTick`, `SafeRemoveUnitAbility`, `CBS_RangeEntry`), rawcodes (`'HmD1'`), handle leaks, or engine flags (`AntiHackEnable*`) in player changelogs. Describe only the player-visible effect.
- **RU + EN parity**: every bullet in `*_RU.txt` must have an accurate `*_EN.txt` counterpart with matching numbers.
- **New heroes**: describe their final kit cleanly without listing internal bugfixes made during development.

Helper commands (`$tk = '.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts'`):

```powershell
# Draft grouped notes from git log (last N commits or since a hash)
node "$tk/cb-changelog.cjs" 15

# List historical changelogs in C:\Games\Choice / C:\Choice
node "$tk/cb-changelog.cjs" list

# Sync current version RU+EN changelogs to C:\Games\Choice / C:\Choice
node "$tk/cb-changelog.cjs" sync
```

> **Note:** Do not commit or push `changelog/` or `.w3x` artifacts unless the user explicitly asks.

## 2. Pre-Release Verification & Build

Before releasing a base map:

```powershell
# 1. Strict JASS parse
& "C:\Users\Maksim\Downloads\pjass.exe" +shadow +filter "C:\Users\Maksim\Downloads\common.j" "C:\Users\Maksim\Downloads\Blizzard.j" "map\war3map.j"

# 2. Static audit (BOM, CRLF, leaks, desyncs)
node "$tk/cb-audit.cjs"

# 3. Clean base build (no Beta tag) -> WC3 Maps\Download & C:\Games\Choice
node "$tk/cb-build.cjs" base
```

(Use `node "$tk/cb-build.cjs" beta3` for test betas; `cb-build.cjs` temporarily tags `Beta 3` and restores clean base names automatically.)

## 3. Version Bump Checklist (All 7 Files)

When starting the next version (e.g. `3.9.1` → `3.9.2`), update every version reference consistently:

```powershell
node "$tk/cb-version.cjs" show
node "$tk/cb-version.cjs" set 3.9.2
```

Verify all 7 files were updated cleanly with `git diff --stat`:
1. `table/w3i.ini` (`map_name = "Choice Battle v<ver> ..."`)
2. `map/war3mapskin.txt` (`UPKEEP_HIGH/LOW/NONE`)
3. `table/en/war3mapskin.txt` (`UPKEEP_HIGH/LOW/NONE`)
4. `map/war3map.j` (`LANG_F("UPKEEP_HIGH/LOW/NONE", ...)` near `//LANG_DATA_END`)
5. `map/[Pinkie]AssembleMap.bat` (base + `Beta1/2/3` `.w3x` names)
6. `map/[PinkieWork]AssembleMap.bat` (base `.w3x` names)
7. `.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/_env.cjs` (`mapFile` fallback)

After bumping, confirm zero leftover old-version strings in those files and re-run `pjass +shadow +filter` + `cb-audit.cjs` before committing (`Start Choice Battle <ver>`).
