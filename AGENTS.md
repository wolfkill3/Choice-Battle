# Warcraft III JASS / UjAPI & Choice-Battle Rules

This repository is a Warcraft III map stored in **w3x2lni (LNI)** format using **JASS + UjAPI**.

> **Single source of truth:** This root `AGENTS.md` is loaded by both **Antigravity** and **OpenAI Codex**. The plugin's 27 skills, CLI helper scripts, and 5 specialist agent guides live in `.agents/plugins/wc3-jass/` (tracked in git).

## Project Layout

- `map/war3map.j` — Main JASS map script (~16.5 MB / 359k+ lines).
- `table/*.ini` — Object editor tables (`ability.ini`, `unit.ini`, `item.ini`, `buff.ini`, `upgrade.ini`, `w3i.ini`, plus `table/en/`).
- `resource/`, `sound/` — Imported textures (`.blp`, `.tga`), models (`.mdx`), and audio.
- `tools/` — Project automation scripts (`channel/`, `guides/`, `icons/`, `lang/`, `roles/`).
- `map/*AssembleMap.bat` — Machine-specific `pjass` + `w2l.exe slk` build scripts.
- `.agents/plugins/wc3-jass/` — Plugin with 27 skills (`skills/*/SKILL.md`), CLI helper scripts (`skills/*/scripts/*.cjs`), and 5 specialist profiles (`agents/*.md`).

## Context Hygiene & Incremental Edits (Critical for Large Files)

- **Never read large ranges** of `map/war3map.j`, `table/ability.ini`, or `table/unit.ini`.
- Locate exact line numbers first using targeted search (`Select-String` with bounded output like `Select-Object -First 40`), then read only the specific function or `[rawcode]` section needed (~50–150 lines).
- When running PowerShell/grep diagnostics, limit output volume so the conversation context stays lean.
- **Edit incrementally**: Apply changes to `map/war3map.j` in small, focused steps (one function or one logical change per step) instead of generating a single huge one-shot Python/PowerShell patch script for many edits at once. Reserve scripts for short, data-driven bulk updates, and verify `git diff` + `pjass` after each logical block.

## JASS & UjAPI Coding Rules

1. **Declarations at function top**: All `local` declarations MUST appear at the very start of the function before any executable statement.
2. **Always initialize locals**: Never read a `local` before assigning a value (reading an uninitialized local crashes/halts the JASS thread silently at runtime).
3. **No variable shadowing**: Avoid naming a `local` or parameter the same as an existing global variable or function parameter.
4. **Handle leak hygiene**:
   - Null local handle variables (`unit`, `group`, `location`, `timer`, `effect`, `trigger`, `boolexpr`, `force`, `rect`, `image`, `lightning`, `texttag`, etc.) before every `return` path.
   - Destroy temporary handles (`RemoveLocation`, `DestroyGroup`, `DestroyEffect`, `DestroyTimer`, etc.) when their lifetime ends.
5. **Desync (`GetLocalPlayer()`) safety**:
   - Never create/destroy synced handles, modify unit/gameplay state, call `GetRandomInt`/`GetRandomReal`, or alter synced control flow inside `if GetLocalPlayer() == ... then`.
   - Keep `GetLocalPlayer()` blocks strictly limited to safe local UI, camera, sound, and visual-only operations.
6. **Verify UjAPI natives**: This map relies on **UjAPI** custom natives declared in `common.j` (on the work PC: `C:\common.j`). Always check the exact native signature in `common.j` rather than assuming Reforged or standard 1.26 signatures.
7. **Preserve encoding and line endings**: Keep existing file encoding (UTF-8 BOM) and CRLF line endings when editing `map/war3map.j` and `table/*.ini`.

## Mandatory English Localization (RU + EN)

This map ships as a single bilingual build (RU + EN via `GetLocale()` / `-en` / `-ru`). Whenever you add or edit any player-visible text or description in Russian, you **MUST** also provide and sync the English translation:

1. **Object tables (`table/*.ini` & `map/war3mapskin.txt`)**:
   - Mirror every change to names, tooltips, or descriptions in the matching `table/en/*.ini` file (`ability.ini`, `item.ini`, `unit.ini`, `buff.ini`) or `table/en/war3mapskin.txt`.
   - Preserve Warcraft III color codes (`|cFF...|r`), line breaks (`|n`), hotkeys, and numeric values accurately in English.
   - After updating `table/en/*`, regenerate the embedded `LANG_DATA` chunks in `map/war3map.j` by running `node tools/lang/gen.js .` (see the `w3x2lni-workflow` skill).
2. **In-code strings (`map/war3map.j`)**:
   - Wrap any new or modified player-visible text in `Lng("ru", "en")` (and use `LANG_TdTitle` / `LANG_QuestBJ` for timer dialog titles and quests so language switching updates them live).
   - Never use `Lng(...)` or localized object text inside synced gameplay logic, string hashes, or equality checks (desync risk).
3. **Changelogs (`changelog/`)**:
   - When updating a `*_RU.txt` changelog, update the matching `*_EN.txt` changelog as well.
4. **Hero Names & Tooltip Style**:
   - Keep hero names and proper titles in English (translate only ability texts and localizable strings).
   - Write tooltips clearly (matching Jiren's style): state actual final damage, and distinguish target cast range from projectile travel range.

## Project Workflow & Safety Additions

- **Prefer UjAPI natives over `Blz*`** where UjAPI equivalents exist (especially in Hit's code and new systems).
- **`if / elseif / else` limit**: split long `elseif` chains every ~20–25 branches with `endif` + a new `if ... endif` block.
- **Verify all exit paths**: check control states (pause, invulnerability, Time Stop), reversals, and projectiles on hit, miss, cancel, death, round/duel end, and Time Stop.
- **Evidence-first diagnostics**: never claim a crash, loading-screen exit, or desync cause without concrete evidence in code or logs (do not treat `AntiHackEnable*` as a proven loading-screen kick cause without proof).
- **Workflow discipline**: preserve unrelated uncommitted edits, commit/push only when explicitly asked, respect "do not build yet", and always report whether a `.mix` pack was modified.

## Mandatory Verification

- After any edit to `map/war3map.j`, run `pjass` validation (`cb-audit.cjs` or see `.agents/plugins/wc3-jass/skills/jass-check/SKILL.md`) before concluding the task.
- When making multi-hunk or scripted edits to `war3map.j`, verify `git diff` on the changed lines and re-run `pjass`.

## Quick CLI Commands (Toolkit)

```powershell
# JASS validation (pjass +shadow +filter, BOM, CRLF, dup globals, diff audit)
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-audit.cjs

# Build maps (paths auto-resolved from map/*AssembleMap.bat)
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs beta6

# Inspect environment / hero / ability / function
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-inspect.cjs env

# Regenerate embedded LANG_DATA after editing table/en/*.ini
node tools/lang/gen.js .

# Bots / crash scan / combat audit / UjAPI lookup
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs
node .agents/plugins/wc3-jass/skills/choice-battle-crash-debug/scripts/cb-crash-scan.cjs
node .agents/plugins/wc3-jass/skills/choice-battle-damage-control/scripts/cb-combat-audit.cjs
node .agents/plugins/wc3-jass/skills/ujapi-reference/scripts/cb-ujapi.cjs
```

## Skills Index (`.agents/plugins/wc3-jass/skills/`)

Before working on a specialized topic, read the matching `SKILL.md`:

| Skill | Path | Purpose |
|---|---|---|
| `ability-viewer` | `.agents/plugins/wc3-jass/skills/ability-viewer/SKILL.md` | Audit hero/ability visuals (models, BLP textures, sounds, animations, UjAPI natives) in LNI or `.w3x` maps via AbilityViewer. |
| `choice-battle-bots` | `.agents/plugins/wc3-jass/skills/choice-battle-bots/SKILL.md` | Design, add, debug, and audit AI bots (`BOT_*` engine) via `cb-bots.cjs`. |
| `choice-battle-channel-abilities` | `.agents/plugins/wc3-jass/skills/choice-battle-channel-abilities/SKILL.md` | Configure Channel (`ANcl`) abilities using `tools/channel/` without Base Order ID conflicts. |
| `choice-battle-crash-debug` | `.agents/plugins/wc3-jass/skills/choice-battle-crash-debug/SKILL.md` | Diagnose fatal crashes (`Errors/*.txt`), loading-screen exits, and desyncs via `cb-crash-scan.cjs`. |
| `choice-battle-damage-control` | `.agents/plugins/wc3-jass/skills/choice-battle-damage-control/SKILL.md` | Damage, CC, pause/invulnerability, shields, HeroSkins, and quickcast (`myCustomDamage`, `SetControlToUnit`, `MapPauseUnit`, `cb-combat-audit.cjs`). |
| `choice-battle-effect-authoring` | `.agents/plugins/wc3-jass/skills/choice-battle-effect-authoring/SKILL.md` | Programmatically create/fix `.mdx` effects & `.blp` textures, diagnose artifacts from video, package `.mix` via MPQEditor. |
| `choice-battle-hero-authoring` | `.agents/plugins/wc3-jass/skills/choice-battle-hero-authoring/SKILL.md` | End-to-end checklist for adding or reworking heroes. |
| `choice-battle-hero-porting` | `.agents/plugins/wc3-jass/skills/choice-battle-hero-porting/SKILL.md` | Port external heroes via BofLib, replacing japi/DzAPI with UjAPI. |
| `choice-battle-icons` | `.agents/plugins/wc3-jass/skills/choice-battle-icons/SKILL.md` | Create BTN/DISBTN/PAS/DISPAS icons strictly via Button Manager and `tools/icons/`. |
| `choice-battle-items-shop` | `.agents/plugins/wc3-jass/skills/choice-battle-items-shop/SKILL.md` | Add or modify items and shops (`item.ini`, `en/item.ini`, `LANG_DATA`, `BOT_Items`). |
| `choice-battle-mix-packs` | `.agents/plugins/wc3-jass/skills/choice-battle-mix-packs/SKILL.md` | Package and update `.mix` / MPQ packs strictly via MPQEditor. |
| `choice-battle-modes-judges` | `.agents/plugins/wc3-jass/skills/choice-battle-modes-judges/SKILL.md` | Game modes, startup timers (`-ff`, mode selection), judge `-take`, and round/duel cleanup. |
| `choice-battle-perf-audit` | `.agents/plugins/wc3-jass/skills/choice-battle-perf-audit/SKILL.md` | Profile FPS hotspots and 32-bit WC3 memory pressure via `cb-perf.cjs`. |
| `choice-battle-projectiles` | `.agents/plugins/wc3-jass/skills/choice-battle-projectiles/SKILL.md` | Projectile trajectories, Time Stop freezing, interception/reflection ownership transfer, cleanup. |
| `choice-battle-range-rings` | `.agents/plugins/wc3-jass/skills/choice-battle-range-rings/SKILL.md` | Alt range circles, AoE rings, and beam markers (`CBS_Range*`, `cb-range-db.cjs`). |
| `choice-battle-release` | `.agents/plugins/wc3-jass/skills/choice-battle-release/SKILL.md` | Player-facing RU+EN changelogs, pre-release checks, version bump across all 7 files. |
| `choice-battle-reversals` | `.agents/plugins/wc3-jass/skills/choice-battle-reversals/SKILL.md` | Counter-stances, melee reversals, and projectile reflections (`Reverse*`, `TSE_ReverseProtected`). |
| `choice-battle-tavern-preview` | `.agents/plugins/wc3-jass/skills/choice-battle-tavern-preview/SKILL.md` | Tavern selection, ability preview slots, roles (`tools/roles/gen.js`), ban protection. |
| `choice-battle-timestop` | `.agents/plugins/wc3-jass/skills/choice-battle-timestop/SKILL.md` | Integrate abilities, timers, effects, projectiles, and debuffs with `TSE_*`. |
| `choice-battle-toolkit` | `.agents/plugins/wc3-jass/skills/choice-battle-toolkit/SKILL.md` | Fast low-token CLI toolkit for inspection, audit, and cross-machine builds. |
| `choice-battle-tooltip-sync` | `.agents/plugins/wc3-jass/skills/choice-battle-tooltip-sync/SKILL.md` | Audit/sync RU+EN tooltips with `war3map.j` values and regenerate `LANG_DATA`. |
| `choice-battle-ui-frames` | `.agents/plugins/wc3-jass/skills/choice-battle-ui-frames/SKILL.md` | Programmatic UjAPI UI frames (no FDF), desync-safe updates, `LANG_RefreshPanels`. |
| `choice-battle-vfx-audio` | `.agents/plugins/wc3-jass/skills/choice-battle-vfx-audio/SKILL.md` | Audit `.mdx` VFX and sound banks (`cb-vfx.cjs`, `cb-mdx.cjs`, `TSE_Eff`, `SND_Arr*`). |
| `jass-check` | `.agents/plugins/wc3-jass/skills/jass-check/SKILL.md` | Validate `war3map.j` with `pjass` and audit for uninitialized locals, leaks, and desyncs. |
| `ujapi-reference` | `.agents/plugins/wc3-jass/skills/ujapi-reference/SKILL.md` | Lookup UjAPI natives/constants in `common.j` (`cb-ujapi.cjs`) and verified WC3 1.26 pitfalls. |
| `w3x2lni-workflow` | `.agents/plugins/wc3-jass/skills/w3x2lni-workflow/SKILL.md` | Navigate w3x2lni LNI layout, run `tools/` generators, and assemble `.w3x` via `w2l.exe`. |
| `wc3-reverse-engineering` | `.agents/plugins/wc3-jass/skills/wc3-reverse-engineering/SKILL.md` | Reverse-engineer WC3 1.26 (`Game.dll`, `Storm.dll`) and `UjAPI.dll` crash dumps and memory layouts. |

## Specialist Agent Profiles (`.agents/plugins/wc3-jass/agents/`)

| Profile | Path | Focus |
|---|---|---|
| `cb-abilities` | `.agents/plugins/wc3-jass/agents/cb-abilities.md` | Ability editing/balancing, Channel (`ANcl`), range rings, RU+EN tooltips. |
| `cb-bugs` | `.agents/plugins/wc3-jass/agents/cb-bugs.md` | Gameplay bugs: Time Stop, reversals, projectiles, CC cleanup, tavern, modes/judges, bots. |
| `cb-crashes` | `.agents/plugins/wc3-jass/agents/cb-crashes.md` | Fatal crashes (`Errors/*.txt`), ASLR offsets, OOM, FPS bottlenecks, desyncs. |
| `cb-heroes` | `.agents/plugins/wc3-jass/agents/cb-heroes.md` | New heroes, kit reworks, porting external heroes (BofLib), tavern/roles/bots. |
| `cb-vfx` | `.agents/plugins/wc3-jass/agents/cb-vfx.md` | `.mdx` VFX, AbilityViewer checks, `TSE_EffFreeze`, icons, `.mix` packs. |
