---
name: ability-viewer
description: "Work efficiently with Choice Battle AbilityViewer across Home and Work PCs: audit hero/ability visuals (models, BLP textures, sounds, animations, UjAPI natives) in LNI or .w3x maps, inspect broken BLP textures across packs/war3.mpq, and maintain AbilityViewer scripts without bloating context."
---

# AbilityViewer Workflow & Visual Audit

Use this skill whenever the user asks to:
- Audit a hero or ability's visuals, models, textures, sounds, or JASS preview accuracy in AbilityViewer.
- Diagnose broken/square/missing `.blp` textures or `.mdx` models across WC3 packs and `war3.mpq`.
- Maintain, fix, or verify `AbilityViewer` (`server.cjs`, `jass-preview.js`, `scene.js`, `lib/war3-model.js`, `map-project.cjs`, `packs.js`, `pick-files.ps1`).

## Portable Path Resolution (Home PC & Work PC)

All scripts in `scripts/` auto-detect paths dynamically via `scripts/_resolve.cjs` — never hardcode single-machine paths:
- `repoDir` (`CHOICE_MAP_DIR` or auto-detected repo root containing `map/war3map.j`).
- `viewerDir` (`CHOICE_VIEWER_DIR` or walks up parent folders for `AbilityViewer/server.cjs`, then checks `C:/Games/Choice/AbilityViewer`, `C:/Choice/AbilityViewer`).
- `warcraftDir` (`viewer-settings.json` → `CHOICE_WARCRAFT_DIR` → `config.json` → auto-scans `Warcraft III` / `Warcraft 3 Frozen Throne` folders containing `war3.mpq`/`War3x.mpq`).
- `startupMap` (`viewer-settings.json` → `config.json` → newest `Choice_Battle_*.w3x` in `<warcraftDir>/Maps/Download`).

## Ready-to-Run CLI Scripts (Prefer Over One-Off Scripts)

Run from the Choice-Battle repository root:

### 1. Audit a hero or ability (LNI or `.w3x`)

```powershell
# Audit from live LNI repo (map/war3map.j + table/*.ini + resource/)
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/audit-hero.cjs Hm

# Audit by hero unit ID or name in the latest built .w3x map
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/audit-hero.cjs Homura --w3x

# Audit a single ability rawcode in a specific .w3x
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/audit-hero.cjs OiG1 --map "C:\Program Files (x86)\Warcraft III\Maps\Download\Choice_Battle_3_8_5.w3x"
```

Reports for every matched ability & variant: effect count, models, missing models/textures, audio cues checked & missing sounds, duration, invalid transforms, and unsupported JASS calls.

### 2. Inspect a BLP texture across LNI `resource/`, packs, and base MPQs

```powershell
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/check-blp.cjs VastoAuraRed_Glow3
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/check-blp.cjs Red_Glow3
```

Prints dimensions, byte size, `content` (0 = JPEG, 1 = paletted), `alphaBits`, corner/center RGBA, and flags solid-color `8x8` placeholder BLPs (`[WARN: SOLID 8x8 PLACEHOLDER!]`).

### 3. Verify AbilityViewer health (after any edit or on a new PC)

```powershell
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/check-viewer.cjs
```

Checks syntax of all AbilityViewer `.js`/`.cjs` files, verifies `warcraftDir`, all WC3 packs (`UjAPI/Patches`, `UjAPI/MPQs`, `redist/miles`, `UjAPIFiles/UjAPI.mpq`), base MPQs (`War3Patch.mpq`, `War3x.mpq`, `War3xlocal.mpq`, `war3.mpq`), LNI `war3map.j`, and `.w3x` map readability.

## Key AbilityViewer Architecture

- `server.cjs` — local HTTP server, dynamic `warcraftDir` & `mapDir`, archive priority (`activeMap` (LNI `resource/`/`sound/`/`map/` or `.w3x`) → extra packs → `UjAPI/Patches` & `MPQs` (sorted by leading `[` count) → `redist/miles` → `UjAPI.mpq` → base WC3 MPQs), `/packs`, `/map-project`, `/browse-files`.
- `map-project.cjs` — `loadMapProject(archive, label)` for `.w3x`/`.w3m` and `loadLniProject(projectDir)` for direct LNI opening without rebuilding `.w3x`.
- `jass-preview.js` — JASS/UjAPI interpreter for 3D preview (`SetSpecialEffectFacing`, `MorphUnitToTypeIdEx`, `SetUnitVertexColor`, `SetSpecialEffectAlpha`, `SetSpecialEffectAnimationFrozen`, `SetUnitAnimationFrozen`, `SetSoundVolumeBJ`, `SetSoundPlayPosition`, etc.).
- `scene.js` + `lib/war3-model.js` — WebGL renderer; world-space `RibbonEmitters` (`previewWorld` / `previewRibbonView`) and `PREM` (`legacy-particles.js`), per-frame `previewOpacity` / `previewTint` / `teamColor`, and sound offset seeking.
- `pick-files.ps1` — Windows file/folder dialogs (`map`, `packs`, `source`, `warcraft`, `mapdir`) using a shown `TopMost` invisible owner form so dialogs always appear above the browser.
- `viewer-language.js` — RU/EN UI translation map (always add EN translations for any new Russian UI text).
