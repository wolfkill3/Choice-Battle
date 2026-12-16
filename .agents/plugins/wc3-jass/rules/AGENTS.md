# Warcraft III JASS / UjAPI & Choice-Battle Rules

This repository is a Warcraft III map stored in **w3x2lni (LNI)** format using **JASS + UjAPI**.

## Project Layout

- `map/war3map.j` — Main JASS map script (~16.5 MB / 330k+ lines).
- `table/*.ini` — Object editor tables (`ability.ini`, `unit.ini`, `item.ini`, `buff.ini`, `upgrade.ini`, `w3i.ini`, plus `table/en/`).
- `resource/`, `sound/` — Imported textures (`.blp`, `.tga`), models (`.mdx`), and audio.
- `tools/` — Project automation scripts (`channel/`, `guides/`, `icons/`, `lang/`, `roles/`).
- `map/*AssembleMap.bat` — Machine-specific `pjass` + `w2l.exe slk` build scripts.

## Context Hygiene & Incremental Edits (Critical for Large Files)

- **Never read large ranges** of `map/war3map.j`, `table/ability.ini`, or `table/unit.ini`.
- Locate exact line numbers first using targeted search (`Select-String` with bounded output like `Select-Object -First 40`), then read only the specific function or `[rawcode]` section needed (~50–150 lines).
- When running PowerShell/grep diagnostics, limit output volume so the conversation context stays lean.
- **Edit incrementally with `edit_file`**: Apply changes to `map/war3map.j` in small, focused steps (one function or one logical change per step) instead of generating a single huge one-shot Python/PowerShell patch script for many edits at once. Reserve scripts for short, data-driven bulk updates, and verify `git diff` + `pjass` after each logical block.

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
6. **Verify UjAPI natives**: This map relies on **UjAPI** custom natives declared in `common.j` (on this machine: `C:\common.j`). Always check the exact native signature in `common.j` rather than assuming Reforged or standard 1.26 signatures.
7. **Preserve encoding and line endings**: Keep existing file encoding and CRLF line endings when editing `map/war3map.j` and `table/*.ini`.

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

- After any edit to `map/war3map.j`, run `pjass` validation (see the `jass-check` skill) before concluding the task.
- When making multi-hunk or scripted edits to `war3map.j`, verify `git diff` on the changed lines and re-run `pjass`.
