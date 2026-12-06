---
name: choice-battle-hero-porting
description: Port external heroes (e.g. from bof/YDWE maps) into Choice Battle via BofLib, replacing japi/DzAPI with UjAPI, integrating Time Stop/reversals/CBS_Range, importing assets via MPQEditor, and registering in tavern/roles/bots.
---

# Porting External Heroes (`choice-battle-hero-porting`)

Use this skill when porting a hero from an external WC3 1.27/YDWE/bof map into Choice Battle.

## 1. Engine & API Adaptation (`BofLib` → UjAPI)

- Reuse `BofLib` wrappers in `map/war3map.j` (`Bof_EXSetEffectZ`, `Bof_EXSetEffectSize`, `Bof_EXSetEffectSpeed`, `Bof_EXEffectMatRotate*`, `Bof_EXSetAbilityState`, `Bof_ResetCd`, `Bof_EXSetUnitMoveType`, `Bof_HeroGroup`) instead of raw japi/DzAPI calls.
- Prefer UjAPI natives over `Blz*` where UjAPI equivalents exist.
- Replace raw `TimerStart` gameplay timers with `TSE_TimerStart` and wrap persistent mid-stop effects with `TSE_EffFreeze` (`choice-battle-timestop`).
- Add `Bof_Rev` / `Bof_RevEnd` or `ReverseIntercept` on all melee/dash/grab contact abilities (`choice-battle-reversals`).
- Replace raw `UnitRemoveAbility` on hidden/disabled abilities with `SafeRemoveUnitAbility`.

## 2. Assets, Tables & Registration

1. Import models, textures, and sounds into the `.mix` pack using **MPQEditor** (`choice-battle-mix-packs`) and generate `BTN`/`DISBTN` icons via **Button Manager** (`choice-battle-icons`).
2. Register voice/SFX preloading in deferred `SND_Arr*` steps (never in `main`).
3. Keep the hero's name and proper title in English; add RU + EN ability tooltips (`choice-battle-tooltip-sync`) and regenerate `LANG_DATA`.
4. Register the hero in `udg_RH`, `HeroBanProtected` (if needed), tavern preview/roles (`choice-battle-tavern-preview`), `CBS_Range` (`choice-battle-range-rings`), and AI bots (`choice-battle-bots`).
