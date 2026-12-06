---
name: choice-battle-vfx-audio
description: Find and audit .mdx visual effects and sound banks in Choice Battle using cb-vfx.cjs and cb-mdx.cjs, register effects with Time Stop (TSE_Eff), and wire deferred SND_Arr* sound loading.
---

# VFX & Audio Workflow (`choice-battle-vfx-audio`)

Use this skill when adding or upgrading hero/ability visuals (`.mdx`) or voice/SFX banks (`SND_Arr*`).

## 1. Finding & Inspecting `.mdx` Effects

`$tk = '.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts'`

### Pre-Built VFX & Model Catalog (Preferred for Picking by Visual Type)
See [VFX_CATALOG.md](VFX_CATALOG.md) for the full taxonomy & counts across all packs (`vfx-catalog.json`, 6,324 models). Query it in <50ms without scanning `F:\`:

```powershell
# Summary statistics (by kind, type, color, shape, size, lifecycle, traits)
node "$tk/cb-vfx-catalog.cjs" stats

# Find effects by visual type, element, color, shape, lifecycle, traits, or unused status
node "$tk/cb-vfx-catalog.cjs" find --kind effect --type slash --color purple --unused
node "$tk/cb-vfx-catalog.cjs" find --kind effect --type ring --shape flat --limit 15
node "$tk/cb-vfx-catalog.cjs" find --kind character --hero Hit
node "$tk/cb-vfx-catalog.cjs" find --trait particles,additive --size small --q fire

# Rebuild catalog after adding/updating .mdx files in ChoiceModels* or resource/
node "$tk/cb-vfx-catalog.cjs" build
```

### Live Pack Search & Binary Inspection

```powershell
# Search available .mdx files across ChoiceModels* packs (shows usedInMap)
node "$tk/cb-vfx.cjs" search purple slash

# Find unused .mdx effects ready for new visuals
node "$tk/cb-vfx.cjs" unused impact

# List all .mdx effects currently used by a hero
node "$tk/cb-vfx.cjs" hero Homura

# Inspect model bounds, sequences, billboard flags, and local vs MPQ textures
node "$tk/cb-mdx.cjs" Homura\WitchAegis.mdx FlashAura.mdx
```

- Check `AbilityViewer` (`ability-viewer` skill) for broken BLP textures or model issues before shipping.
- Register persistent/animated spell effects with `TSE_Eff` so they freeze during Time Stop.

## 2. Deferred Sound Banks (`SND_Arr*`)

- **Never** add heavy `CreateSound` preloading to `main` or loading-screen initialization (causes loading-screen stalls and silent exits).
- Add new hero/ability sounds to `SND_Arr*` steps loaded post-start via `SND_ArrStep` (`SND_ArrInit`).
- Update `LDP_Tick` step counts if the total number of `SND_LoadStep` stages changes.
- Use `SndN(...)` round-robin sound rotation for overlapping voice/SFX lines so consecutive casts do not cut each other off.
