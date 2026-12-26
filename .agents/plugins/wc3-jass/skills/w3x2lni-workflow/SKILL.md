---
name: w3x2lni-workflow
description: Navigate Choice-Battle's w3x2lni LNI map layout (war3map.j, table/*.ini, tools/) efficiently without bloating context, and assemble .w3x map builds via w2l.exe. Use when searching abilities/units/items by rawcode, running tools/ generators, or building the map.
---

# Choice-Battle `w3x2lni` Workflow

Use this skill for efficient navigation of `war3map.j` and `table/*.ini`, working with `tools/`, and assembling `.w3x` builds.

## 1. Fast Navigation Without Context Bloat

`map/war3map.j` (~16.5 MB), `table/ability.ini` (~6 MB), and `table/unit.ini` (~2.8 MB) are too large to scan linearly.

### Find a JASS function or rawcode in `map/war3map.j`

```powershell
Select-String -Path "map\war3map.j" -Pattern "function\s+\w*MyName\w*|'A0VE'" | Select-Object -First 40
```

Then read only the matched line range with `read_file`.

### Find an object entry in `table/*.ini` by rawcode

```powershell
Select-String -Path "table\ability.ini","table\unit.ini","table\item.ini","table\buff.ini" -Pattern "^\[A0VE\]"
```

Once you have the line number, read ~40–100 lines starting from that line to view the full `[RAWCODE]` block. Remember to check `table/en/` as well if editing localized tooltips or names.

## 2. Bilingual Localization (`table/en/` & `tools/lang/gen.js`)

The map bundles both Russian and English in one `.w3x` (`table/*.ini` = RU, `table/en/*.ini` = EN). Whenever you add or modify object names, tooltips, or descriptions:

1. Update the Russian entry in `table/<kind>.ini` (or `map/war3mapskin.txt`).
2. Add/update the matching English translation in `table/en/<kind>.ini` (or `table/en/war3mapskin.txt`). Tracked fields:
   - `ability.ini`: `Tip`, `Ubertip`, `Researchtip`, `Researchubertip`, `Untip`, `Unubertip`
   - `item.ini`: `Name`, `Tip`, `Ubertip`, `Description`
   - `unit.ini`: `Name`, `Tip`, `Ubertip`, `Awakentip`, `Revivetip`
   - `buff.ini`: `Bufftip`, `Buffubertip`
   - `war3mapskin.txt`: `[FrameDef]` entries
3. Regenerate the embedded `//LANG_DATA_BEGIN`..`//LANG_DATA_END` JASS chunks in `map/war3map.j`:

```powershell
node tools/lang/gen.js .
```

4. For player-visible strings directly inside `map/war3map.j`, write `Lng("ru", "en")` (never wrap asset paths, rawcodes, `StringHash` keys, or gameplay comparisons).
5. Run `pjass` (`jass-check` skill) after `gen.js` to confirm `map/war3map.j` still compiles cleanly.

## 3. Project Tooling (`tools/`)

Before writing one-off scripts, check existing project generators in `tools/`:

- `tools/channel/` — Channel ability field generators (`gen.js`, `fields.js`, `abord.js`).
- `tools/lang/` — Localization extraction/generation (`core.j`, `extract.js`, `gen.js`, `manual.js`).
- `tools/icons/` — BLP/icon processing helpers (`blphalf.js`, `gear.js`, `hero.js`, `white.js`).
- `tools/roles/` — Hero role generation (`gen.js`).
- `tools/guides/` — In-map guide import/export docs and `ChoiceGuideLauncher.cs`.

## 4. Building the `.w3x` Map (`w2l.exe`)

Always run `pjass` (`jass-check` skill) **before** building the `.w3x`.

Local `w2l.exe` paths on this machine:
- `C:\Choice\w3x2lni_enUS_v2.7.1\w2l.exe`
- `C:\Users\Maxim\Downloads\w3x2lni_enUS_v2.7.1\w2l.exe`

Assemble an SLK-optimized `.w3x` build (matching `map/[PinkieWork]AssembleMap.bat`):

```powershell
& "C:\Choice\w3x2lni_enUS_v2.7.1\w2l.exe" slk "C:\Choice\ChoiceBattleVadik\Choice-Battle" "<output-path.w3x>"
```

Ask the user for the target output `.w3x` filename/path before overwriting a release or Warcraft III `Maps\Download` build, unless they specified it.
