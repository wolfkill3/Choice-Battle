---
name: choice-battle-toolkit
description: Fast, low-token CLI toolkit for Choice-Battle (hero/ability/MDX inspection, JASS audit, and cross-machine base/Beta map builds). Works automatically on both home and work PCs by resolving paths from map/*AssembleMap.bat. Use before running ad-hoc grep/Node scripts or manual map builds.
---

# Choice-Battle Toolkit

Use these bundled scripts inside `.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/` to save tokens, avoid ad-hoc scripts, and keep builds consistent across both home and work PCs.

## Cross-Machine Path Resolution (`_env.cjs`)

Paths (`pjass.exe`, `common.j`, `Blizzard.j`, `w2l.exe`, output `.w3x` folders, `Warcraft III`, `ChoiceModels*`) are resolved automatically from:
1. Environment overrides (`CB_PJASS`, `CB_COMMON_J`, `CB_BLIZZARD_J`, `CB_W2L`, `CB_WC3_DIR`, `CB_MODELS_DIRS`),
2. Existing paths parsed from `map/[Pinkie]AssembleMap.bat`, `map/[PinkieWork]AssembleMap.bat`, `map/AssembleMap.bat`,
3. Standard Windows fallbacks (`C:\pjass.exe`, `~/Downloads/pjass.exe`, etc.).

## Commands

Run from the repository root (`Choice-Battle`):

```powershell
$tk = '.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts'

# 1. Check detected paths on this PC (home or work)
node "$tk/cb-inspect.cjs" env

# 2. Inspect a hero (rawcode, abilities with Rng/Area, JASS function lines)
node "$tk/cb-inspect.cjs" hero Homura

# 3. Inspect a single ability (RU+EN Ubertip, Rng/Area/Cool/Cost, war3map.j refs)
node "$tk/cb-inspect.cjs" ability HmG1

# 4. Read a JASS function by exact name using the cached temp index (no 16 MB scan)
node "$tk/cb-inspect.cjs" fn HomuraUnlockDevil

# 5. Audit tooltips for a hero, ability, or the whole map (missing CD/Range/AoE, uncolored STR/AGI/INT, RU/EN parity)
node "$tk/cb-tooltips.cjs" Homura
node "$tk/cb-tooltips.cjs" --all

# 6. Inspect MDX files (axes bbox, SEQS, billboard flags, local vs MPQ textures)
node "$tk/cb-mdx.cjs" Homura\WitchAegis.mdx FlashAura.mdx

# 7. Fast audit of diff-touched functions (pjass +shadow +filter, BOM/CRLF, leaks, desync)
node "$tk/cb-audit.cjs"
# Full-map audit:
node "$tk/cb-audit.cjs" --full

# 8. Cross-machine build (no pause, copies to all detected output folders)
node "$tk/cb-build.cjs" base            # clean base map (no Beta tag)
node "$tk/cb-build.cjs" beta3           # temporarily tags Beta 3, builds Beta3.w3x, restores clean base names (supports any beta<N>)
node "$tk/cb-build.cjs" all --lang      # regenerates LANG_DATA, builds base + Beta 3

# 9. Map version management & creating new betas (updates w3i.ini, war3mapskin.txt, EN, war3map.j, *AssembleMap.bat)
node "$tk/cb-version.cjs" show
node "$tk/cb-version.cjs" set 3.8.6
node "$tk/cb-version.cjs" beta 4

# 10. Translation parity audit & LANG_DATA sync
node "$tk/cb-translate.cjs" audit       # cyrillic in EN, missing EN sections/Ubertips, RU/EN numeric mismatches
node "$tk/cb-translate.cjs" sync        # node tools/lang/gen.js . + pjass +shadow +filter

# 11. Balance sheet, hero checklist, FPS profiler, changelog draft, and VFX library search
node "$tk/cb-balance.cjs" Homura        # hero stats + table of abilities (Cost/Cool/Rng/Area/scaling)
node "$tk/cb-hero-audit.cjs" Homura     # one-shot audit: code leaks + MDX check + tooltips
node "$tk/cb-perf.cjs"                  # FPS hotspots (ultra-fast timers, CreateUnit/AddSpecialEffect/GroupEnum in ticks)
node "$tk/cb-changelog.cjs" 15          # grouped changelog draft from git log (last N commits or <hash>)
node "$tk/cb-changelog.cjs" list        # list historical changelogs in C:\Games\Choice (home) / C:\Choice (work)
node "$tk/cb-changelog.cjs" sync        # copy current version RU+EN changelogs to C:\Games\Choice or C:\Choice
node "$tk/cb-vfx.cjs" search purple rift  # find matching .mdx across ChoiceModels* packs (shows usedInMap)
node "$tk/cb-vfx.cjs" unused slash      # find unused .mdx effects ready to use for hero visuals
node "$tk/cb-vfx.cjs" hero Homura       # list all .mdx effects used per hero function
node "$tk/cb-vfx-catalog.cjs" stats     # summary of indexed VFX & models (kind/type/color/shape/traits)
node "$tk/cb-vfx-catalog.cjs" find --kind effect --type slash --color purple --unused
```

## Project Conventions (Choice-Battle)

- **Hero transformations**: use standard WC3 Bear Form (`_parent = "Abrf"`, `Requires = ""`, `Requiresamount = ""`, `UnitAddAbility` + `IssueImmediateOrder(u, "bearform")` + `UnitRemoveAbility`), and register revert in `RemoveTransformation` (via `ExecuteFunc` bridge if the revert function is declared lower in `war3map.j`).
- **Base vs Beta map names**: keep `table/w3i.ini`, `map/war3mapskin.txt`, `table/en/war3mapskin.txt`, and `LANG_F("UPKEEP_*")` clean (no `Beta N`). Use `cb-build.cjs beta3` when building test betas so `Beta 3` is applied only during the beta build and restored automatically.
- **Alt range indicator (`CBS_Range`)**: tooltips should include `Дальность:` / `Range:` and `AoE:` inside `|cFF00A5FF...|r` (RU + EN); abilities with global `Rng > 6500` or dynamic scaling need explicit overrides in `CBS_RangeTick`.
- **Changelogs (`C:\Games\Choice` home / `C:\Choice` work + `changelog/*_RU.txt` & `*_EN.txt`)**: unified format `@here` -> `<version>` -> general notes -> `**Heroes**` -> `**Items**`; heroes and items MUST be sorted strictly in **alphabetical order** (A-Z). For newly added heroes in that version, describe their final kit cleanly without listing internal changes/fixes; omit mini-technical details (handle leaks, sound banks, internal UI plumbing). Do not push `changelog/` unless explicitly asked.
