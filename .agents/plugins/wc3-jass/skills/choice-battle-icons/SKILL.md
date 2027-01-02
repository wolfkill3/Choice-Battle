---
name: choice-battle-icons
description: Create standard Warcraft III BTN/DISBTN/PAS/DISPAS icons for Choice Battle strictly using Button Manager (closing it after use) and tools/icons/ helpers.
---

# Choice Battle Icon Creation (`choice-battle-icons`)

Use this skill when creating or updating hero portraits, ability icons (`BTN` / `DISBTN` / `PAS` / `DISPAS`), or item icons.

## 1. Mandatory Tooling (`Button Manager`)

- Use **Button Manager** for all standard Warcraft III `BTN`, `DISBTN`, `PAS`, and `DISPAS` icon borders and conversions.
- **Always close** the launched Button Manager instance once icon processing is finished.

## 2. Project Icon Scripts (`tools/icons/`) & Paths

Available helper scripts in `tools/icons/`:
- `blphalf.js` — downscale/resize `.blp` textures when needed.
- `hero.js`, `gear.js`, `white.js` — project-specific icon processing helpers.

Import paths:
- Active icons: `ReplaceableTextures\CommandButtons\BTN...blp` (or `PAS...blp`)
- Disabled icons: `ReplaceableTextures\CommandButtonsDisabled\DISBTN...blp` (or `DISPAS...blp`)
- Verify both normal and disabled paths exist in the map (`resource/`) or `.mix` pack so abilities never show green squares on pause/cooldown/disabled state.
