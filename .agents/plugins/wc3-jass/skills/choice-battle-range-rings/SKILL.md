---
name: choice-battle-range-rings
description: Configure and audit Choice Battle Alt range circles, AoE rings, and beam endpoint markers (CBS_RngSet, CBS_RangeTick, CBS_RangeHT, CBS_RangeOpt toggle, and cb-range-db.cjs).
---

# Range Rings, AoE & Beam Markers (`choice-battle-range-rings`)

Use this skill when adding or fixing `Alt` range/AoE indicators (`CBS_Range*`).

## 1. Range Registration (`CBS_RngSet` & `CBS_RangeTick`)

- Static abilities use `call CBS_RngSet('<rawcode>', castOrTravelRange, aoe, mode)`:
  - `mode = 0`: standard circle / cast range + target AoE.
  - `mode = 1`: directional beam / line marker (`CBS_RangeDrawBoundaries`).
  - `mode = 2`: self-centered AoE ring.
- **Global abilities**: do **not** register map-wide global abilities (e.g., `HtG1` Time Skip) in `CBS_RngSet` — drawing a global ring is meaningless.
- **Dynamic scaling**: abilities whose range/AoE depends on hero level, stats, channel time, or form (e.g., `HtE1`, `IoR1`, bow scaling) must be overridden inside `CBS_RangeTick`.
- **Cast range vs travel distance**: distinguish target cast range from projectile travel distance in both tooltips and `CBS_Range`.

## 2. Prebuilt DB & Settings Toggle

- Rebuild the prebuilt `CBS_RangeHT` chunk when tooltip/table range metadata changes (`cb-range-db.cjs`).
- Players can toggle range circles on/off via the **«Показывать круги» / «Show range circles»** checkbox (`CBS_RangeOpt` / `CBS_RangeOptChk`, persisted in `CBS_FILE`).
- Keep `CBS_RangeReadTip` and all tooltip parsing well below the 1023-byte string limit.
