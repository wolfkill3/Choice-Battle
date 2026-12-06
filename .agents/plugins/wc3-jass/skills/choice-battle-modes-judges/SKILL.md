---
name: choice-battle-modes-judges
description: Work with Choice Battle game modes, startup timers (-ff InitForfeit and mode selection InitTrig_Table), judge -take/-take N slot takeover, BOT_SlotPlaying, and round/duel end cleanup.
---

# Game Modes, Judges & Round Lifecycle (`choice-battle-modes-judges`)

Use this skill when modifying game modes, startup timers, judge commands (`-take`), forfeit (`-ff`), or round/duel transitions.

## 1. Startup Timers & Deferred Loading Alignment

- `InitForfeit` (`StartVoting`, `-ff` vote) and `InitTrig_Table` (mode selection dialog) run after `LANG_LoadTick` and `SND_ArrStep` finish so players do not lag during mode pick or `-ff`.
- When adjusting deferred load periods in `LANG_Init` (`LANG_LoadTick`) or `SND_ArrInit` (`SND_ArrStep`), keep `InitForfeit` (`30s`) and `InitTrig_Table` (`36s`) safely after full load completion.

## 2. Judges (`-take` / `-take N`) & Slot Checks

- Judges can take slots of players who left before hero selection as well as empty slots via `-take N` in **any** game mode.
- Use `BOT_SlotPlaying(...)` / `PlayerOn(...)` consistently when checking whether a player slot is active.

## 3. Round & Duel End Cleanup

When a round (`round`) or duel ends:
- Revert active Bear Form / temporary transformations via `RemoveTransformation`.
- Cancel active dashes, grabs, channels, and protection watchdogs (e.g., `HitTApproach`, `Guy_ProtectionTick`, `Iori_Clear`).
- Ensure any paused/invulnerable state set by a hero skill restores cleanly only if that skill owns the hold (see `Guy_SetGrab` / `Guy_Release`).
