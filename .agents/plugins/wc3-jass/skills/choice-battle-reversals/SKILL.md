---
name: choice-battle-reversals
description: Implement and audit Choice Battle counter-stances, melee reversals (like D counters and Jiren self-cast E), and projectile reflections using ReverseBegin/ReverseEnd, ReverseIntercept, ReverseBlocked, TSE_ReverseProtected, and reflected projectile ownership transfer.
---

# Choice Battle Reversals, Counters & Reflections (`choice-battle-reversals`)

Use this skill when creating, modifying, or auditing counter-stances (e.g., **Jiren self-cast E**, **Garp G**, **UI Goku**, **Royal Guard**, **Avalon**, **Kurapika E**, melee **D** counters), melee/dash contact interceptions (**Zoro Onigiri**, **Gon W**, **Goku W**, **Guy**, **Iori**, **Hit**), or projectile reflections.

## 1. Defender Counter-Stance (`ReverseBegin` / `ReverseEnd`)

1. Start a counter window with `call ReverseBegin(caster)` — sets `SH_ReverseUnit` and `ANTITARGET_ABILITY = true` in `HH[GetHandleId(caster)]`.
2. During the stance timer, poll `LoadUnitHandle(HH, rvId, REVERSE_TARGET)`:
   - When non-null, an attacker triggered `ReverseIntercept(attacker, defender)` (or `Bof_Rev(src, tgt)`).
   - Clear `REVERSE_TARGET` (`RemoveSavedHandle(HH, rvId, REVERSE_TARGET)`), end the stance with `call ReverseEnd(rvId)`, and execute the counter-attack against the intercepted `attacker`.
3. On stance timeout, interruption, round end, or unit death, always call `call ReverseEnd(rvId)` and clear `REVERSE_TARGET`.

## 2. Contact / Dash / Grab Interception (`ReverseIntercept` / `Bof_Rev`)

Every melee dash, grab, or close-range contact ability (like **Zoro Onigiri**, **Gon W**, **Goku W**, **Guy** dashes/grabs, **Iori** dashes/grabs, **Hit** T/combo) MUST check for an active counter on contact **before** dealing damage or applying `TARGET_ABILITY`/pause:

```jass
if ReverseIntercept(caster, target) then
    // 1. Do NOT deal damage or apply TARGET_ABILITY / grab / stun
    // 2. Remove temporary cast invulnerability (`SetUnitInvulnerable(caster, false)`) so the counter-hit lands
    // 3. Abort movement/dash/timers and restore pathing/pause cleanly
    return
endif
```

- For abilities using the `Bof_Rev(src, tgt)` / `Bof_RevEnd(c)` helper:
  - `Bof_Rev` automatically maps dummy/clone attackers to `Hero[PId(OwnerOf(src))]`, clears invulnerability on `rvS`, and sets `REVERSE_TARGET`.
  - Abilities that hold the caster (`MapPauseUnit` / `SetUnitInvulnerable`) must check `Bof_RevEnd(caster)` each tick to cancel cleanly when intercepted.
- Failing to clean up movement, pause, or invulnerability when intercepted leaves the attacker stuck, un-hittable, or permanently invulnerable.

## 3. Blocking, Time Stop & Item Rules

- `ReverseActiveId(rvId)` checks `ANTITARGET_ABILITY` and `not ReverseBlocked(rvUnit)`.
- `ReverseBlocked(rvUnit)` blocks counters if:
  - `'Bwul'` (anti-counter item active buff) is present on `rvUnit`, **except** when `'A19B'` (Regi T mark penetration) is active.
  - `TSE_ReverseBlocked(rvUnit)` is `true` (`TSE_TargetFrozen`, `HitTPauseCount > 0`, or `TSEReverseIgnore > 0`), **unless** `TSE_ReverseProtected(rvUnit)` is `true` (`'TSrs'`, `'TSkr'`, or `TSE_HT[-1]` time-resistance).

## 4. Projectile Reflection Ownership

When a counter/reflect stance redirects an incoming projectile, transfer damage/effect attribution to the reflecting caster (e.g., `IoriReflectedSource` pattern in `Iori_*` abilities) so kills, lifesteal, and burn credit the reflector.

## 5. Quick Hero Reversal Audit

```powershell
Select-String -Path 'map\war3map.j' -Pattern 'ReverseBegin|ReverseEnd|ReverseIntercept|Bof_Rev' | Select-Object -First 40 LineNumber, Line
```
