---
name: choice-battle-timestop
description: Integrate Choice Battle abilities, timers, effects, projectiles, and debuffs with the global Time Stop engine (TSE_*, CC_UnitEx, BF_UnitEx, TSE_StopEx) and audit heroes for missing Time Stop hooks.
---

# Choice Battle Time Stop Integration (`choice-battle-timestop`)

Use this skill when adding or auditing hero abilities, timers, projectiles, debuffs, or visual effects for global Time Stop compatibility.

## 1. Mandatory Time Stop Rules

1. **Timers (`TSE_TimerStart`)**:
   - All gameplay timers (dashes, channels, delayed hits, DoTs, grab durations) MUST use `TSE_TimerStart` instead of raw `TimerStart` so Time Stop pauses and resumes them cleanly.
   - Exception: round/death safety watchdogs (e.g., `Guy_WatchProtection`) that must keep checking `round` / `UnitIsAlive` even during Time Stop.
2. **Effects (`TSE_Eff` / `TSE_EffFreeze`)**:
   - `TSE_Eff` is the tracked `handlelist` and `TSE_EffFreeze(e)` is the freeze helper (called automatically via `TSE_EffEnum` when Time Stop starts).
   - For effects spawned mid-Time Stop (e.g. inside `TSE_On`), call `if TSE_On then call TSE_EffFreeze(e) endif` so their animations freeze immediately.
   - `TSE_StopEx` restores original effect time scales, preserving `0` (never overwrite `0` with `1.0`).
3. **Projectiles**:
   - Register custom projectiles with `TSE_*` missile tracking; `TSE_StopEx` preserves `0 < speed < 1` projectile speeds.
4. **Debuffs & Control (`CC_UnitEx` / `BF_UnitEx`)**:
   - Use `CC_UnitEx` / `BF_UnitEx` for custom disables/debuffs so newly applied debuffs during Time Stop are paused and do not expire prematurely while time is frozen.
5. **Round / Duel End Cleanup**:
   - Always cancel active dashes, grabs, and channel timers when `round` changes or a unit dies (see `HitTApproach`, `Guy_ProtectionTick`, `Iori_Clear`).

## 2. Quick Hero Time Stop Audit

Run from repo root (replace prefix regex with the hero's function prefix, e.g. `^Guy_` or `^Iori_`):

```powershell
node -e "
const fs=require('fs'), lines=fs.readFileSync('map/war3map.j','utf8').split(/\r?\n/);
let cur=null; const out={rawTimer:[],tseTimer:[],noTseEff:[]};
for(let i=0;i<lines.length;i++){
  const t=lines[i].trim();
  if(!cur){ const m=t.match(/^function\s+(Guy_\w+)\s+takes\b/); if(m) cur={n:m[1],s:i+1}; }
  else if(/^endfunction\b/.test(t)){
    const b=lines.slice(cur.s-1,i+1).join('\n');
    if(/\bTimerStart\s*\(/.test(b)) out.rawTimer.push(cur.n+':'+cur.s);
    if(/\bTSE_TimerStart\s*\(/.test(b)) out.tseTimer.push(cur.n+':'+cur.s);
    if(/\bAddSpecialEffect(?:Target)?\s*\(/.test(b)&&!/\bTSE_/.test(b)) out.noTseEff.push(cur.n+':'+cur.s);
    cur=null;
  }
}
console.log(JSON.stringify(out,null,2));
"
```
