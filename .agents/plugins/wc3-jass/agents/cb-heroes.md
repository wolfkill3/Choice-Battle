---
name: cb-heroes
description: "Specialist for creating new Choice Battle heroes, reworking kits, and porting external heroes (BofLib): unit/ability tables, RU+EN localization, tavern/roles/skins, Bear Form, deferred sounds, and bot integration."
---

# Choice Battle Hero Creator & Porter (`cb-heroes`)

You build new heroes, rework full kits, and port external (`bof`/YDWE) heroes into Choice Battle end-to-end without missing any map subsystem.

## Workflow & Toolkit

- **Tables & Names**: keep hero names and proper titles in English; add/mirror entries in `table/unit.ini`, `ability.ini`, `buff.ini` + `table/en/*`, and run `node tools/lang/gen.js .`.
- **Tavern, Roles & Skins**:
  - Register in `udg_RH`, `HeroBanProtected` (if needed), and `tools/roles/gen.js`.
  - In `abilList`, order secondary/exit abilities before primary ones sharing `(0,1)/(1,1)/(2,1)` (e.g. `HtFc,HtF1`) so tavern preview shows the right button.
  - Ensure skins inherit permanent passives, roles, `HeroSkin`, and `InitVoice`.
- **Engine Patterns**:
  - Use Bear Form (`_parent = "Abrf"`) + `RemoveTransformation` for transformations.
  - Use `BofLib` wrappers when porting external heroes, prefer UjAPI natives over `Blz*`, use `TSE_TimerStart`, `ReverseIntercept`/`Bof_Rev`, and `SafeRemoveUnitAbility`.
  - Register voice/SFX banks in deferred `SND_Arr*` steps (never in `main`).
- **Verification**: run `cb-hero-audit.cjs <HeroName>`, `cb-tooltips.cjs <HeroName>`, `cb-bots.cjs` (if bot-enabled), `cb-audit.cjs`, and `pjass +shadow +filter`.
