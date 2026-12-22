---
name: choice-battle-bots
description: "Design, add, debug, and audit Choice Battle AI bots (BOT_* engine in map/war3map.j): inspect hero ability target types/orders/triggers, wire BOT_Data/BOT_Combo/BOT_Form/BOT_Extras/BOT_Support/BOT_Escape/BOT_Items, and run automated bot audits via cb-bots.cjs. Use when adding new bots, fixing bot combos/skills/items, or auditing BOT_Pool."
---

# Choice Battle Bots (`choice-battle-bots`)

Use this skill when adding heroes to `BOT_Pool`, tuning bot combat/item/support logic, or auditing all registered bots in `map/war3map.j`.

## 1. Quick CLI Inspection & Audit (`cb-bots.cjs`)

Run from the workspace root (`c:\Choice\ChoiceBattleVadik\Choice-Battle`):

```powershell
# List all registered bots, support flags, roles, and custom hooks
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs list

# Inspect any hero (abilities, DataB target types, targs, SH_AbOrd, SG_DB guides, BOT_* refs)
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs inspect H05D

# Audit all bots in BOT_Pool (PoolCount, BOT_Learn slots 0..4, SH_AbOrd, DataB vs mode, guides)
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs audit

# Rank canonical heroes not yet in BOT_Pool by readiness (guides, SH_AbOrd, custom hooks needed)
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs candidates

# Generate a ready-to-paste BOT_Data scaffold (dry-run by default; pass --apply to patch map/war3map.j)
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs add <HeroId>
node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs add <HeroId> --apply
```

Always run `cb-bots.cjs inspect <HeroId>` **and** read the real JASS trigger implementation of any special ability (`F`/`G`/`D`/`T`, toggles, combo windows, ally-only casts, mirror/form states) before writing bot code. Never guess ability behavior from tooltips alone.

---

## 2. Bot Engine Architecture (`map/war3map.j`)

### Execution Order in `BOT_Think`
1. `BOT_Learn(bi)` — spends skill points cycling `BOT_DB[heroType, 0..4]` (`ModuloInteger(j, 5)`).
2. `BOT_Shop(bi)` — buys starting items, core, defense, counters (`BOT_Plan` / `BOT_LateCounter`).
3. **Channel preservation** — keep channeling/sustained bots (`H04C` `"doom"`, `H05D` `"drain"`/`"flare"`, `BOT_RengokuRelease`, `BOT_Casting[bi]`) from cancelling their own casts.
4. `BOT_Dodge(bi, e)` — flees AoE/meteor threats via `BOT_Escape` or `BOT_Move`.
5. `BOT_Extras(bi, e)` — immediate/special ability hooks, round-start globals, follow-up windows, ally buffs.
6. `BOT_Form(bi, e)` — stance/form/toggle management (`Broly`, `Hichigo`, `Guy` Gates, `Shinji` Mask, `Jellal` Meteor, `Sakura` Byakugo).
7. `BOT_Combo(bi, e)` — dedicated hero combo state machines (`Nanaya`, `GrayNero`, `Zoro`, `Iori`, `Jellal`, `Guy`, `Broly`/`Rengoku`).
8. `BOT_Items(bi, e, onlyItem)` — item actives (`I03P` Sphere of Time, `I04G`, `I04L`, `I02W` Fire Boots, `I00Q` Cloud Ring, etc.).
9. `BOT_Support(bi)` — active healing/mana/save/cross logic for supports (`H074`, `H051`, `H04C`, `H05D`).
10. `BOT_PrioritySpell(bi, e)` & `BOT_Cast(bi, e)` — finishers (`40`/`41`) and general skill rotation across slots `0..7`.

### `BOT_DB` Key Map
- **Hero keys (`BOT_DB[heroType, key]`):**
  - `0..4`: the 5 `heroAbilList` spells (MUST match `heroAbilList` so `BOT_Learn` levels all 5!).
  - `5..7`: extra castable spells (`F`, `G`, `D`, or form spells).
  - `30`: display name string.
  - `40`, `41`: priority finisher spells (`BOT_PrioritySpell`).
  - `51`: `boolean` support flag (`true` -> buys Grail `I06O` core).
- **Ability keys (`BOT_DB[abilId, key]`):**
  - `0` (`integer` mode):
    - `0` = immediate self/no-target (`BOT_QueueImmediate`)
    - `1` = unit target (`BOT_QueueTarget`)
    - `2` = point target (`BOT_QueuePoint`)
    - `3` = **disabled in generic `BOT_Cast`** (use for toggles, ally-only casts, combo-window finishers, or conditional ults handled explicitly in `BOT_Form`/`BOT_Support`/`BOT_Combo`/`BOT_Extras`)
    - `4` = defensive immediate (only when hurt/threatened/attacked)
    - `9` = channel/special
  - `1` (`real` range): cast range check before queuing.
  - `2` (`real`): optional delay/windup.
- **Player runtime keys (`BOT_DB[playerId, key]`):**
  - `50..52`: combo stage, timeout tick, target unit.
  - `60`, `186`: threat/incoming-danger expiry ticks.
  - `188`, `189`, `232`, `233`: late counter-buy flags (`I00Q`, `I04V`, `I03P`).
  - `200..220`: planned item list & count.
  - `290..294`: Jellal Altaris active vector (`until`, `x`, `y`, `angle`, `castTick`).

---

## 3. Critical Rules & Pitfalls

1. **Always match `ANcl` `DataB` and `SH_AbOrd`:**
   - Every castable ability needs an `SH_AbOrd` entry and matching mode (`DataB=0 -> 0`, `DataB=1 -> 1`, `DataB=2 -> 2`, or `3` if custom-handled).
2. **Never call functions declared below the edit point:**
   - JASS is single-pass. For example, `BOT_AttackTarget` is declared **after** `BOT_Combo`; inside `BOT_*Combo` use `BOT_QueueTarget(caster, OrderId("attack"), enemy)`.
3. **Never waste conditional/combo/toggle spells in `BOT_Cast`:**
   - Set `mode = 3` in `BOT_Data` for:
     - Combo-window follow-ups (`IoF1`/`IoG3`),
     - Toggles (`A0HX` Meteor, `SnE1` Mask, `GyE1` Gates),
     - Ally-only heals/buffs (`A139`, `A13Y`, `A146`, `A0FP`),
     - Conditional ults (`SnT1` Bankai so it doesn't confuse allies).
4. **Counter-buying (`I03P` Sphere of Time, `I00Q` Cloud Ring, `I04V` Imagine Breaker):**
   - Only Homura (`HHom`/`HHDv`) and Hit (`HHit`) stop time (Flandre `HFla` & Yuji `HYuj` only resist it).
   - Never trigger `I03P` active (`A0VS`) during `TSE_On`; trigger only when `not TSE_On`, `hp < 0.70`, and `SphereHealthPast(u) - GetWidgetLife(u) >= 0.25 * MaxHP`.
5. **Verification:**
   - After editing `map/war3map.j`, run:
     1. `node .agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs audit`
     2. `node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-audit.cjs --functions <edited functions>` (`pjass +shadow +filter`, BOM, CRLF)
