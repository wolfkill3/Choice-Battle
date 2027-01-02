---
name: choice-battle-projectiles
description: "Design and audit Choice Battle projectiles: trajectory/Z-height, Time Stop freezing/restoration (0 < speed < 1), interception/reflection ownership transfer, and cleanup on all exit paths."
---

# Choice Battle Projectiles & Interception (`choice-battle-projectiles`)

Read the project's projectile documentation before designing or auditing projectile systems:
- `tools/guides/ProjectileInterception.ru.md`
- `tools/guides/ProjectileRosterAudit.ru.md`

## 1. Core Projectile Rules

- **All exit paths**: verify projectile state, dummy units, effects, and timers clean up cleanly on **hit**, **miss/max range**, **caster cancel/death**, **round/duel end**, and **Time Stop**.
- **Time Stop (`TSE_*`)**:
  - Register custom projectiles with the Time Stop engine so they freeze in place during Time Stop and resume afterward.
  - `TSE_StopEx` MUST preserve `0 < speed < 1` projectile speeds rather than resetting them to `1.0`.
- **Reflection & Ownership Transfer**:
  - When a counter/reflect stance redirects a projectile, transfer source attribution (e.g., `IoriReflectedSource` pattern) so damage, kills, lifesteal, and debuffs belong to the reflector.
- **Range & Homing**:
  - For unit-targeted auto-attacks or homing missiles (e.g. Homura), ensure `MissileHoming_1` and projectile damage/target fallbacks are properly populated.
  - Distinguish target cast range from projectile travel distance in tooltips and `CBS_Range`.
