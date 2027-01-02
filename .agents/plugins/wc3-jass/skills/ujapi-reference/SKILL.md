---
name: ujapi-reference
description: Fast CLI lookup of UjAPI natives, constants, and types in local common.j (via cb-ujapi.cjs) plus a reference of verified WC3 1.26 + UjAPI engine pitfalls (AntiHackEnable*, CAbility hide/disable underflow, 1023-byte string limit, GetLocalPlayer/LANG_EN desync rules, and loading-screen safety).
---

# UjAPI Reference & Engine Pitfalls (`ujapi-reference`)

Never guess UjAPI native signatures or standard-1.26 vs Reforged differences. Look up the exact declaration in local `common.j` first.

## 1. CLI Lookup (`cb-ujapi.cjs`)

`cb-ujapi.cjs` resolves `common.j` automatically via `_env.cjs` on both home and work PCs:

```powershell
$uj = '.agents/plugins/wc3-jass/skills/ujapi-reference/scripts/cb-ujapi.cjs'

# Search native declarations
node "$uj" native HideAbility
node "$uj" native Projectile
node "$uj" native AntiHack

# Search constants or types
node "$uj" const EVENT_PLAYER
node "$uj" type effect

# General case-insensitive search (with custom limit)
node "$uj" search SetUnitScale --limit 20
```

## 2. Verified WC3 1.26 + UjAPI Pitfalls

- **`AntiHackEnable*` Flags**:
  - `AntiHackEnable*` only kicks clients when cheats/hacks are detected — do **not** treat it as a proven cause of generic loading-screen silent exits without concrete log/code evidence.
- **Loading-Screen Stalls & Op-Limit**:
  - Keep `main` / loading-screen init minimal. Heavy `LANG_Data*` chunks, string-table caching, and `SND_Arr*` sound creation must run on post-start timers (`LANG_LoadTick`, `SND_ArrStep`), keeping synced tick work identical across RU and EN clients.
- **`CAbility` Counter Underflow Crash (`UnitRemoveAbility`)**:
  - `BlzUnitHideAbility` and `BlzUnitDisableAbility` increment internal counters. Calling raw `UnitRemoveAbility` while counters are mismatched or underflowed can free a `CAbility` prematurely and crash WC3 (e.g., `'HmD1'`).
  - Always use `SafeRemoveUnitAbility` when removing abilities that can be hidden or disabled.
- **1023-Byte String Limit**:
  - JASS strings approaching/exceeding ~1023 bytes can truncate or destabilize `Preload` / tooltip / frame calls (`CBS_RangeReadTip` had this bug). Keep chunks well below 900 bytes.
- **`GetLocalPlayer()` & `LANG_EN` Desync Rules**:
  - Never create/destroy synced handles (`CreateUnit`, `CreateTimer`, `CreateGroup`, `CreateTrigger`, `AddSpecialEffect`), call `GetRandomInt`/`GetRandomReal`, call `UnitAddAbility`/`UnitRemoveAbility`, or change synced `ExecuteFunc`/loop iteration counts inside `GetLocalPlayer()` or `if LANG_EN` branches.
  - Keep `LANG_EN` / `GetLocalPlayer()` limited to local UI text, frames, camera, and local visual/sound tweaks, while keeping synced timer steps identical on all clients.
- **Time Stop (`TSE_StopEx`) Restoration**:
  - Preserve `0` effect time scales and `0 < speed < 1` projectile speeds rather than clamping or overwriting them to `1.0` on restore.
- **`if / elseif / else` Chain Limit**:
  - JASS has a parser/nesting limit on `if / elseif / else` chains (each `elseif` increases nesting depth). Split long dispatchers (every ~20–25 `elseif` branches) with `endif` + a new `if ... endif` block.
