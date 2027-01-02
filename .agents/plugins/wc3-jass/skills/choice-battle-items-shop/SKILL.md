---
name: choice-battle-items-shop
description: Add or modify Choice Battle items and shops (table/item.ini + table/en/item.ini, LANG_DATA, Sh_LangRefresh, Time Stop/reversal/silence-block interactions, and BOT_Items).
---

# Items & Shop Integration (`choice-battle-items-shop`)

Use this skill when adding, reworking, or auditing items and shop UI in Choice Battle.

## 1. Object Tables & Shop Localization

1. Edit item stats/tooltips in `table/item.ini` and mirror every player-visible string in `table/en/item.ini`.
2. Regenerate `LANG_DATA` (`node tools/lang/gen.js .`) so `-en`/`-ru` updates item names and descriptions.
3. If shop UI labels or categories changed, verify `Sh_LangRefresh` (called from `LANG_RefreshPanels`) updates cleanly on `-en`/`-ru`.
4. Keep item tooltips formatted consistently with RU/EN numeric parity (`cb-translate.cjs audit`).

## 2. Gameplay & Bot Integration

- **Time Stop**: item projectiles/effects (e.g., `Kaleidostick Ruby`) must freeze during Time Stop and resume cleanly afterward (`TSE_*`).
- **Counter / Reversal Blocking**: active anti-counter items apply `'Bwul'` (checked in `ReverseBlocked`, with Regi T `'A19B'` as the explicit penetration exception).
- **Silence / Shield Interactions**: verify items like `Boros Armor` cleanly protect against silence while active and clean up on break/drop/sell.
- **Bots**: update `BOT_Items` (`choice-battle-bots` skill) if bots should buy or counter-buy the item (e.g., `Sphere of Time` against Time Stop heroes).
