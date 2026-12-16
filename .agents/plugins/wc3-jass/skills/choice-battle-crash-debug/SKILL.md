---
name: choice-battle-crash-debug
description: Diagnose Choice Battle fatal crashes (Errors/*.txt), silent loading-screen exits, and multiplayer desyncs using cb-crash-scan.cjs, pjass +shadow +filter, and targeted war3map.j triage checklists.
---

# Crash, Load-Exit & Desync Debugging (`choice-battle-crash-debug`)

Use this skill when investigating a WC3 crash log, a silent exit during map loading/start, or a multiplayer desync.

## 1. Automated Static Scan & Crash Log Grouping (`cb-crash-scan.cjs`)

Run `cb-crash-scan.cjs` to scan diff-touched functions, a specific function, the entire `map/war3map.j`, or group Choice Battle + UjAPI 343 crash logs from `Errors/*.txt`:

```powershell
$cs = '.agents/plugins/wc3-jass/skills/choice-battle-crash-debug/scripts/cb-crash-scan.cjs'

# Scan functions touched in current git diff (default)
node "$cs"

# Scan a specific JASS function
node "$cs" --fn SafeRemoveUnitAbility

# Full-map static scan (capped at 50 issues)
node "$cs" --full

# Aggregate Choice Battle + UjAPI 1.1.35.343 crash logs in WC3 Errors/ (normalizes ASLR -> Module+RVA)
node "$cs" --errors 20
```

Static checks on `war3map.j`:
- `antihack-enabled`: `AntiHackEnable*(true)` (silent loading-screen exit risk).
- `raw-remove-ability`: `BlzUnitHideAbility`/`BlzUnitDisableAbility` paired with raw `UnitRemoveAbility` instead of `SafeRemoveUnitAbility` (`CAbility` underflow crash risk).
- `local-branch-desync`: synced handle creation, RNG, or `UnitAddAbility`/`UnitRemoveAbility` inside `GetLocalPlayer()` or `LANG_EN` branches.
- `long-string-literal`: string literals > 900 bytes (WC3 1023-byte limit hazard).

Always pair with `cb-audit.cjs`:

```powershell
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-audit.cjs
```

## 2. Verified Choice Battle + UjAPI 1.1.35.343 Crash Signatures (`Errors/*.txt`)

From 393 analyzed Choice Battle + UjAPI `1.1.35.343` crash logs (normalized by module base + RVA):

| Signature | Likely Root Cause | Action / Fix |
|---|---|---|
| `Game.dll+0x2EA87` | Freed/invalid `CAbility` or agent pointer via UjAPI hook (e.g. `BlzUnitHide/DisableAbility` counter underflow before `UnitRemoveAbility`) | Replace raw `UnitRemoveAbility` with `SafeRemoveUnitAbility`; check ability/unit validity before UjAPI calls |
| `Storm.dll+0x1A2A3` | MPQ / `.mix` asset read crash (`UjAPI\Patches\*.mix` minipacks or corrupted model/texture) | Check if crash happens only with external `.mix` packs (`Minipack_*` / `PackUpdate_*`); test without `.mix` |
| `Storm.dll+0x24993` / `+0x2498C` / `+0x33E80` | `Storm.dll` heap or string-table memory corruption / allocation failure | Check long strings (>1023 bytes), string churn on startup, and freed handle/string reuse |
| `Game.dll+0xD7066` / `+0xD7073` | JASS VM dereferencing a freed/dangling handle (`timer`, `trigger`, `effect`, `group`) | Null local handles, pause/destroy timers cleanly on round/duel end, avoid double-destroy |
| `NULL+0x0` (`0x00000000`) | Call through a freed object's vtable or null function/callback pointer | Audit callbacks/destructors and object lifetime around `ExecuteFunc` / timers / ability cleanup |
| `Game.dll+0x37A90` / `+0x430C91` | `Game.dll` unit/ability struct access with null/destroyed target (`+0x374`, etc.) | Guard `GetTriggerUnit()` / target unit (`!= null`, alive/valid) before reading/mutating unit state |
| `UjAPI.dll+0xCE855` | Null pointer dereference inside a `UjAPI.dll` native | Verify every handle/frame/unit argument passed to UjAPI natives is non-null |
| `ASSERT .\funcs.cpp:75` / `.\SFile.cpp:4072` | 32-bit WC3 out-of-memory or MPQ stream allocation failure | Reduce peak memory/preloading on loading screen (`LANG_LoadTick`, `SND_ArrStep`, `.mix` memory footprint) |

## 3. Triage by Symptom

### A. Silent Exit on Loading Screen or Map Start
1. Check `AntiHackEnable*` calls in `war3map.j` — all must be `false`.
2. Check if heavy loops, `CreateSound`, or `LANG_Data*` / `LANG_CacheStep` work moved back onto `main` / loading screen instead of `LANG_LoadTick` / `SND_ArrStep`.
3. Check for uninitialized `local` variables in startup triggers (reading an uninitialized local silently halts the JASS thread).

### B. Fatal Error / `Errors/*.txt` In-Game
1. Run `node "$cs" --errors 10` to identify the `Module+0xRVA` signature and compare against the table above.
2. Check `pjass +shadow +filter` for variable shadowing or invalid `Filter` usage.
3. Check dangling timer/unit references on round/duel end (e.g., approach dashes or channel timers not cancelled in cleanup).
4. Check division by zero in kill/stat handlers or `null` arguments in UjAPI natives.

### C. Multiplayer Desync
1. Inspect `git diff map/war3map.j` for any `GetLocalPlayer()`, `GetLocale()`, or `LANG_EN` branch that alters handle creation/destruction, `ExecuteFunc` call counts, loop bounds, `GetRandomInt`/`GetRandomReal`, or unit/ability/damage/gameplay state.
2. Verify `Lng(...)` is never used in synced string hashes or gameplay comparisons.
