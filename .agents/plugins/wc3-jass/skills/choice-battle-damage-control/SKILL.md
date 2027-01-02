---
name: choice-battle-damage-control
description: Apply and audit Choice Battle damage, healing/mana (CH_Heal, CH_Mana, CH_SyncHP/MP), crowd control, pause/invulnerability, shields, lethal saves, HeroSkin mappings, and CBS_Qc* quickcast bindings using myCustomDamage, SetControlToUnit, MapPauseUnit, and cb-combat-audit.cjs.
---

# Damage, Control, Saves & Combat Audit (`choice-battle-damage-control`)

Use this skill when writing or auditing damage, CC/debuffs, pause/invulnerability holds, shields, lethal-damage saves, skin mappings, or quickcast bindings.

## 1. Core Combat Helpers (Verified Signatures)

- **Damage**: always prefer `myCustomDamage(whichUnit, target, amount, attack, ranged, attackType, damageType, weaponType)` (or `myCustomDamageTimed`, which uses `TSE_TimerStart`) instead of raw `UnitDamageTarget` so shields, Time Stop damage hold (`TSE_HoldDmg`), and damage hooks behave consistently.
- **Crowd Control**: `SetControlToUnit(caster, target, time, types)` (e.g., `"stun"`, `"blind"`, `"silence"`, etc.).
  - Always guard with `UnitIsAlive(target)` before applying post-hit debuffs (e.g., flash grenade blind).
- **Pause & Invulnerability**:
  - Use `MapPauseUnit(unit, flag)` and respect `HeroHasShield(unit)` / `TARGET_ABILITY`.
  - When holding a unit, restore prior pause/invulnerable state only if this ability owns the hold (`Guy_SetGrab`/`Guy_Release` pattern).
- **Lethal-Damage Saves**: explicitly zero event damage on lethal save triggers so the unit does not still die from residual event damage.
- **Healing & Mana Restoration (`CH_*`)**:
  - Always use `CH_Heal(from, to, base, flags)` and `CH_Mana(from, to, base, flags)` for active HP/MP restoration (never combine raw `SetWidgetLife`/`SetWidgetMana` with `HealTextTag(..., "HealthRes"/"ManaRes")` or `myCustomHeal2`/`myCustomMana2`).
  - Whenever code directly **sets or drops** HP/MP (cutscenes like Madoka F3, lethal saves like Anbu `I03F`, revives, downward `YujiD` swaps, or forced mana drains that should bypass Ice Boots), immediately call `CH_SyncHP(u)` / `CH_SyncMP(u)` after `SetWidgetLife`/`SetUnitState` so `CH_AntiHealTick` and `CH_Flush*` do not treat the direct edit as native regen or spell mana cost.
  - Keep all HP/MP multipliers in `RecoveryAdjusted` and mana-cost modifiers in `myCustomMana3`, register affected units with `CH_WatchUnit(u)`, and never reintroduce `0.01s` delta-polling timers for heals, antiheal, or mana mods.

## 2. On-Demand CLI Audit (`cb-combat-audit.cjs`)

```powershell
$ca = '.agents/plugins/wc3-jass/skills/choice-battle-damage-control/scripts/cb-combat-audit.cjs'

# Audit all functions of a hero prefix (damage, CC, pause, timers, reversals)
node "$ca" hero Iori_

# Look up HeroSkin mappings (optional rawcode/filter)
node "$ca" skins H06D

# Look up CBS_Qc* quickcast bindings/handlers
node "$ca" qc HtF2
```
