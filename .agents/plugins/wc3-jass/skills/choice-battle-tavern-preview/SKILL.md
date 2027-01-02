---
name: choice-battle-tavern-preview
description: Configure Choice Battle tavern hero selection, ability preview slots (OnButtonSelectHero, OnButtonAddonAbility, Condition_AbilityString*, TavSwapShow), roles (tools/roles/gen.js), and ban protection.
---

# Tavern Preview, Ability Slots & Roles (`choice-battle-tavern-preview`)

Use this skill when adding a hero/skin to a tavern or fixing how abilities appear in the tavern preview UI.

## 1. Tavern Slot Layout (`OnButtonSelectHero`)

- Slots `0..4` (`Q/W/E/R/T`) are populated from `UNIT_SF_HERO_ABILITY_LIST` (`heroAbilList`) by `ABILITY_IF_BUTTON_HOTKEY_RESEARCH`.
- Slots `5..7` (`F/G/D`) are populated from `UNIT_SF_ABILITY_LIST` (`abilList`) by `(Buttonpos_1, Buttonpos_2)`:
  - `(1, 1)` → slot `5` (`F`)
  - `(2, 1)` → slot `6` (`G`)
  - `(0, 1)` → slot `7` (`D`)
- **Critical `abilList` order rule**: because `OnButtonSelectHero` loops through `abilList` in order, if a hero has a hidden/secondary ability sharing `(1, 1)` (e.g., `HtFc` `Exit stance` and `HtF1` `Vital Point Attack`), put the secondary/exit ability **before** the primary one (`HtFc,HtF1`) so the primary ability wins the tavern preview slot.

## 2. Expandable Abilities & Tooltips

- Register expandable/sub-skill buttons in `Condition_AbilityString*` (`Condition_AbilityString`, `2`, `3`, or `TavSwapAdd`) so `TavernAbilityBorderOpenable` lights up.
- Update `OnButtonAddonAbility` when clicking an expandable button opens `TavernBarAdditionalAbilityList`.
  - **Remember the JASS `if / elseif / else` nesting limit**: split long `elseif` chains every ~20–25 branches with `endif` + a new `if ... endif`.
- Use `TavSwapShow` for swap previews.

## 3. Roster, Roles & Anti-Ban

- Register new hero rawcodes in `udg_RH`, `HeroBanProtected` (if ban-protected), and tavern roles (`TavRole_Set` / `node tools/roles/gen.js`).
- Keep hero names and proper titles in English across RU and EN tables.
