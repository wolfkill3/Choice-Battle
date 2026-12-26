---
name: choice-battle-ui-frames
description: Build and maintain programmatic UjAPI UI frames in Choice Battle (no FDF files used), local-player frame updates without desyncs, CBS_FILE / Preloader settings persistence, and live -en/-ru LANG_RefreshPanels hooks.
---

# Programmatic UjAPI UI Frames & Settings (`choice-battle-ui-frames`)

Choice Battle builds all custom UI frames **programmatically via UjAPI natives** (`BlzCreateFrameByType`, etc.) and does **not** use `.fdf` files.

## 1. Frame Creation & Layout

- Check exact UjAPI frame native signatures first with `cb-ujapi.cjs native Frame`.
- Create shared frame handles identically on all clients (never create/destroy `framehandle`s inside `GetLocalPlayer()`).
- Use `BlzFrameSetVisible`, `BlzFrameSetText`, `BlzFrameSetTexture`, and `BlzFrameSetPoint` / `BlzFrameSetAbsPoint` safely; put player-specific visibility/text inside `if GetLocalPlayer() == p then`.

## 2. Live Language Switching (`-en` / `-ru`)

- Wrap player-visible frame strings in `Lng("ru", "en")` and register UI refresh callbacks inside `LANG_RefreshPanels` (in `tools/lang/core.j` and `map/war3map.j`, e.g. `Sh_LangRefresh`, `TavRole_LangRefresh`, `CBS_LangRefresh`).
- Keep frame strings well under the WC3 1023-byte limit.

## 3. Settings Persistence (`CBS_FILE` / `Preloader`)

- Settings are serialized into `Preloader(CBS_FILE)` via `Player(14)` name payload (`CB1;...`, e.g. field 48 in `LANG_Saved`).
- Always restore `GetPlayerName(Player(14))` immediately after `Preloader(CBS_FILE)`.
- Never pass strings approaching 1023 bytes to `Preload` / `Preloader`.
