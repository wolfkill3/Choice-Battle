---
name: wc3-reverse-engineering
description: Reverse-engineer WC3 1.26 (Game.dll, Storm.dll) and UjAPI.dll (1.1.35.343) crash dumps, ASLR module+RVA offsets, JASS native handlers, CUnit/CAbility/CEffect/CFrame memory layouts, and UjAPI native wrappers.
---

# WC3 1.26 & UjAPI Reverse Engineering (`wc3-reverse-engineering`)

Use this skill when mapping `Errors/*.txt` crash addresses to `Game.dll` / `Storm.dll` / `UjAPI.dll`, analyzing object/memory corruption, or verifying how a UjAPI native interacts with WC3 1.26 internals.

## 1. Normalizing ASLR Addresses (`Module+0xRVA`)

WC3 1.26 (`build 6401`) and `UjAPI.dll` (`1.1.35.343`) relocate across runs (ASLR). Raw addresses like `0x0288EA87` vs `0x6F02EA87` are the **same** instruction once normalized:

1. Find the `Loaded Modules` / `Loaded DLLs` range `0xLO - 0xHI` containing the faulting `EIP` or stack frame.
2. Compute `RVA = addr - LO` (e.g., `0x6F02EA87 - 0x6F000000 = Game.dll+0x2EA87`).
3. Run the automated aggregator to normalize all Choice Battle + UjAPI 343 logs at once:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-crash-debug/scripts/cb-crash-scan.cjs --errors 20
   ```

## 2. Analyzing Fault Patterns in `Game.dll` / `Storm.dll` / `UjAPI.dll`

- **Access Violation reading small offset (`0x00000014`, `0x00000034`, `0x0000006C`, `0x00000374`)**:
  - Null pointer passed into an engine/UjAPI function that dereferences a struct field (`[reg+offset]`). Check for missing `!= null` guards on `unit`, `ability`, `framehandle`, or destroyed widgets.
- **Fault at `0x00000000` (`NULL+0x0`)**:
  - Virtual call through a zeroed/freed vtable pointer or null callback.
- **`Game.dll+0x2EA87` with `UjAPI.dll` on stack**:
  - Freed/corrupted `CAbility` or agent pointer accessed after `BlzUnitHideAbility` / `BlzUnitDisableAbility` counter underflow and `UnitRemoveAbility` (fix: `SafeRemoveUnitAbility`).
- **`Storm.dll+0x1A2A3` with `UjAPI\Patches\*.mix` on stack**:
  - External MPQ/minipack asset stream read failure inside `Storm.dll`.
- **`Game.dll+0xD7066` / `+0xD7073`**:
  - JASS VM handle table dereference on a destroyed/dangling handle (`timer`, `trigger`, `effect`, `group`).

## 3. Inspecting JASS Natives in `game.dll` & `UjAPI.dll`

When gameplay logic, simulation, or bug analysis depends on exact WC3 1.26 / UjAPI native behavior (clamping, `float32` rounding, lazy regen, max HP/MP scaling, native overrides), inspect the binaries directly instead of assuming Reforged or standard behavior:

- **Default binary paths**:
  - Home PC: `C:\Program Files (x86)\Warcraft III\game.dll`, `C:\Program Files (x86)\Warcraft III\UjAPIFiles\UjAPI.dll`
  - Work PC: `C:\Program Files (x86)\Warcraft 3 Frozen Throne\Game.dll` (`ImageBase 0x6F000000`, `SizeOfImage 0xBB5000`, `Timestamp 0x4D83BB00`)
- **Locating native handlers**:
  - **`game.dll`**: search `.rdata` for the null-terminated ASCII native name, then find code refs matching `mov edx, <name_va>; mov ecx, <handler_va>; call RegisterNative` (`BA <name> B9 <handler> E8 ...`).
  - **`UjAPI.dll`**: search `.rdata` for the native name, then find `mov eax, <handler_va>; test bl, bl; ... mov edx, <name_va>; push <sig>; cmovne ecx, eax; call 0x10080120`. Always check whether `UjAPI.dll` overrides a standard `game.dll` native (in-game init passes `cl=1` to `0x100803C0`, so UjAPI overrides like `GetUnitState`, `SetUnitState`, `GetUnitAbilityLevel`, and `UnitAddAbility` are active).
- **Disassembly hygiene**:
  - Use a scratch Python PE loader + `capstone` (`CS_ARCH_X86`, `CS_MODE_32`, installed with `pip install --target <scratch>/pydeps capstone` to avoid modifying global Python).
  - Never name a scratch helper `dis.py` (it shadows Python's stdlib `dis` and breaks `capstone`/`inspect`).
- **Verified references**:
  - JASS native internals & UjAPI overrides: [references/native-internals.md](./references/native-internals.md)
  - Engine render, bones, drawlists, emitters/ribbons, IAT hooks, LAA/`TSList` warning & UjAPI 232–428 conflict map: [references/engine-render-internals.md](./references/engine-render-internals.md)

## 4. Verification Discipline

- **Never guess** `Game.dll` / `UjAPI.dll` RVAs, struct offsets, or native signatures from memory.
- Always verify UjAPI native signatures via `cb-ujapi.cjs` against local `common.j` and verify crash RVAs/stack frames directly from `Errors/*.txt` or binary inspection.
