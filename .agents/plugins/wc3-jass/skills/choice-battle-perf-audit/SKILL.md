---
name: choice-battle-perf-audit
description: Profile Choice Battle FPS hotspots and 32-bit WC3 memory pressure using cb-perf.cjs, optimize fast 0.01-0.03s timers, and keep deferred startup loading smooth.
---

# FPS & 32-Bit Memory Performance Audit (`choice-battle-perf-audit`)

Use this skill when investigating FPS drops, micro-stutters, or 32-bit WC3 out-of-memory crashes (`funcs.cpp:75`, `SFile.cpp:4072`).

## 1. Run `cb-perf.cjs`

```powershell
node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-perf.cjs
```

Focus on:
- Fast periodic timers (`0.01–0.03s`) that call `CreateUnit`, `AddSpecialEffect`, `GroupEnumUnitsInRange`, or allocate/destroy groups/locations every tick.
- Unbounded group/hashtable growth across rounds (missing `DestroyGroup` / `FlushChildHashtable`).

## 2. Startup & 32-Bit Memory Hygiene

- Keep `main` / loading screen free of heavy `LANG_Data*` / `LANG_CacheStep` / `SND_Arr*` loops.
- Spread post-start `LANG_LoadTick` (e.g. `250`-entry batches at `0.10s`, 1 chunk/tick) and `SND_ArrStep` (`1.2s` per step) so weak PCs and EN clients do not stutter.
- Keep `LANG_CacheStep` skipping RU clients immediately (`if not LANG_EN`) while preserving identical synced tick counts across all players.
- Prefer pre-allocated reusable `group` handles over `CreateGroup()`/`DestroyGroup()` inside hot 0.02–0.03s loops.
