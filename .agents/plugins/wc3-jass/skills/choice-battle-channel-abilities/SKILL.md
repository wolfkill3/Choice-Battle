---
name: choice-battle-channel-abilities
description: Configure Warcraft III Channel (ANcl) abilities in Choice Battle using tools/channel/ (gen.js, fields.js, abord.js), avoiding Base Order ID conflicts and verifying visibility/target/interrupt flags.
---

# Channel (`ANcl`) Abilities (`choice-battle-channel-abilities`)

Use this skill when creating or editing `ANcl`-based hero or item abilities.

## 1. Project Channel Tooling (`tools/channel/`)

Check existing helpers before editing `ANcl` fields manually:
- `tools/channel/gen.js`
- `tools/channel/fields.js`
- `tools/channel/abord.js`

## 2. Mandatory `ANcl` Checks

- **Unique `Base Order ID` (`Order` / `DataF1`)**: two abilities on the same hero (including passive/hidden or transformed-form abilities) must **never** share the same `Base Order ID` unless intentionally swapped/hidden, otherwise casting one triggers the other.
- **Target type (`DataC1`) & Options (`DataE1`)**: verify visible-in-command-card flag (`1`), targeting image (`DataD1` AoE), universal spell / physical flags, and disable-other-abilities (`DataB1`) match the skill's intended behavior.
- **Follow-through time (`DataA1`)**: keep `DataA1` aligned with JASS cast/channel duration so `SPELL_EFFECT` / `SPELL_ENDCAST` triggers fire reliably and do not lock the hero.
- **Hotkey & `Buttonpos`**: mirror `Buttonpos_1`/`Buttonpos_2`, `Hotkey`, `Researchhotkey`, and `Tip`/`Ubertip` in `table/en/ability.ini` and regenerate `LANG_DATA`.
