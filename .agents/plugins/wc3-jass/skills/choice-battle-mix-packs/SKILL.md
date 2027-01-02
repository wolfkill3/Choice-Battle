---
name: choice-battle-mix-packs
description: Package and update external .mix / MPQ asset packs for Choice Battle strictly using MPQEditor (never custom MPQ/MIX writers), respecting [ prefix priority and import paths.
---

# Choice Battle `.mix` & MPQ Asset Packs (`choice-battle-mix-packs`)

Use this skill when adding, updating, or auditing external `.mix` / `.mpq` asset packs (e.g., `UjAPI\Patches\[[[[[Minipack_3.8.mix`).

## 1. Mandatory Tooling

- **Always use `MPQEditor`** (`H:\mpqeditru64\MPQEditor.exe`) to create, modify, or repack `.mix` / `.mpq` archives.
- **Never** use custom/ad-hoc MPQ or `.mix` writer scripts — malformed archives cause `Storm.dll+0x1A2A3` crashes.

## 2. Priority, Paths & Verification

- **Load priority**: external packs in `UjAPI\Patches\` override by filename prefix — more leading `[` characters give higher priority (e.g., `[[[[[Minipack_3.8.mix`).
- **Import paths**: verify exact internal paths match `table/*.ini` and `war3map.j` (`ReplaceableTextures\CommandButtons\...`, `<Hero>\...mdx`, `Voice\...mp3`), and respect any texture size limits requested.
- **Reporting**: always state explicitly in your final response whether any `.mix` pack was modified or left untouched.
- **Testing**: confirm assets load cleanly in `AbilityViewer` (`ability-viewer` skill) and in-game without `Storm.dll` read errors.
