---
name: choice-battle-hero-authoring
description: "End-to-end checklist for adding or reworking Choice Battle heroes: object tables (unit/ability/buff + EN + LANG_DATA), tavern/roles, Alt range rings (CBS_RangeHT), deferred sound loading, Bear Form transformations, Time Stop compatibility, SafeRemoveUnitAbility, and bot integration."
---

# Choice Battle Hero Authoring & Rework (`choice-battle-hero-authoring`)

Follow this checklist when creating a new hero, adding a skin, or reworking an existing hero so no map subsystem is left out of sync.

## 1. Object Tables & Localization

1. Edit hero, ability, and buff entries in `table/unit.ini`, `table/ability.ini`, and `table/buff.ini`.
2. Mirror every player-visible name, hotkey, tooltip, and description into `table/en/unit.ini`, `table/en/ability.ini`, and `table/en/buff.ini`.
3. Regenerate `LANG_DATA` in `map/war3map.j`:
   ```powershell
   node tools/lang/gen.js .
   ```
4. Never wrap synced gameplay logic or string hashes in `Lng(...)`.

## 2. Tavern, Roles, Skins & Visuals

- **Tavern & Roles**: register the hero in its tavern and update `tools/roles/` if needed.
- **Skins**: verify skins inherit the original hero's permanent passive abilities and tavern role.
- **Alt Range / AoE Rings (`CBS_Range`)**:
  - Include `Дальность:` / `Range:` and `AoE:` inside `|cFF00A5FF...|r` in both RU and EN tooltips.
  - Abilities with global `Rng > 6500` or dynamic scaling (level/channel/stats) must be handled in `CBS_RangeTick`.
  - Rebuild `CBS_RangeHT` if prebuilt range DB entries changed (`cb-range-db.cjs`).
- **Deferred Sound Loading**:
  - Register new hero voice/SFX banks in `SND_Arr*` (loaded via `SND_ArrStep` after game start), **never** inside `main` or loading-screen init.

## 3. Mandatory Choice-Battle Engine Patterns

- **Transformations**: use WC3 Bear Form (`_parent = "Abrf"`, `Requires = ""`, `Requiresamount = ""`, `UnitAddAbility` + `IssueImmediateOrder(u, "bearform")` + `UnitRemoveAbility`) and register revert in `RemoveTransformation` (use `ExecuteFunc` bridge if the revert function is declared lower in `war3map.j`).
- **Time Stop Compatibility**:
  - Use `TSE_TimerStart` for hero timers that should freeze during global Time Stop.
  - Register debuffs/CC cleanly with `CC_UnitEx` / `BF_UnitEx` so newly applied debuffs pause during Time Stop and expire properly afterward.
  - Preserve `0` effect time scales and `0 < speed < 1` projectile speeds on `TSE_StopEx` restore.
- **Ability Removal Crash Prevention**:
  - Whenever an ability may have been hidden or disabled (`BlzUnitHideAbility` / `BlzUnitDisableAbility`), remove it with `SafeRemoveUnitAbility` instead of raw `UnitRemoveAbility` to prevent `CAbility` counter underflow crashes.
- **Lethal-Damage Saves**:
  - On lethal-hit prevention triggers, explicitly zero event damage (`BlzSetEventDamage(0.)` / damage negation helper) and skip applying post-hit debuffs to dead targets.

## 4. Verification & Bot Handoff

Run from repo root (`$tk = '.agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts'`):

```powershell
node "$tk/cb-hero-audit.cjs" <HeroName>
node "$tk/cb-balance.cjs" <HeroName>
node "$tk/cb-tooltips.cjs" <HeroName>
node "$tk/cb-audit.cjs"
```

If the hero is playable by AI bots or its combos/forms/items changed, also follow the `choice-battle-bots` skill and run `cb-bots.cjs`.
