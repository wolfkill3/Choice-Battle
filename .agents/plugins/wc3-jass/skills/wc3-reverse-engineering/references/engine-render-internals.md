# Verified `Game.dll` (1.26.0.6401) Render, Audio, Storm & UjAPI Conflict Map

All RVAs below were verified directly against `Game.dll` (`ImageBase = 0x6F000000`, `SizeOfImage = 0xBB5000`, `Timestamp = 0x4D83BB00`) and checked across `UjAPI.dll` builds `232..428`.

## 1. Critical Engine Constraints

- **No LAA / `sthigh` (> 2 GB VA):** WC3 1.26 (and 1.28.5, confirmed by Unryze) uses signed `int32_t` negative-address sentinels in `TSList`. Patching `war3.exe` with LAA or allocating engine structures above `0x80000000` is unsafe and causes silent corruption/crashes.
- **`CGxDeviceD3d` vs `CGxDeviceOpenGl`:** `g_GxDevice` (`+0xACBD40`) points to `CGxDeviceD3d` under D3D8 and DXVK/Vulkan, but `CGxDeviceOpenGl` under `-opengl`. Skinning VB/IB ring limits (`0x530811..0x531351`) live strictly inside `CGxDeviceD3d`; bone matrices, draw lists, sorting, JPEG, audio, and Storm live above `CGxDevice` and apply to all backends.
- **Pinning `.mix` plugins:** `Mss32.dll` unloads `.mix` DLLs lacking `RIB_Main` unless self-pinned with `GetModuleHandleExA(GET_MODULE_HANDLE_EX_FLAG_PIN | GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS, ...)`.
- **Zero-UCRT (Win7 SP0–Win11):** Link custom `.mix` plugins against `msvcrt.dll` only (`msvcrt.def`, `-U_UCRT -D__USE_MINGW_ANSI_STDIO=0`) to avoid `api-ms-win-crt-*` dependencies on unpatched Win7.

## 2. Verified `Game.dll` 1.26.0.6401 RVAs

### `g_GxDevice` & Render Rings (`CGxDeviceD3d`)
- `g_GxDevice` global: `+0xACBD40` (store site `+0x526D45`: `E8 76 33 00 00 A3 40 BD AC 6F EB`).
- 7 VB/IB pointers inside `CGxDeviceD3d`: `uint32_t[7]` at `dev + 0x664..0x67C` (only patch ring caps when `dev == NULL` or all 7 are `0`).
- **Vertex ring** (`0x4000` default): imm32 at `+0x530813`, `+0x530B41`, `+0x531352`.
- **Index ring** (`0xC000` default): imm32 at `+0x5308F7`, `+0x530B34`, `+0x531345`.

### Bone Matrix Ring
- `AllocBoneMatrices` (`+0x508730`): prologue `56 8B F1 85 F6`. **UjAPI 405+/428 detours `+0x508730` for dynamic bone growth** — always check prologue before patching.
- `InitBoneMatrixRing` (`+0x50B760`): `void __cdecl (void)`, default cap `30000` (`0x7530`) imm32 at `+0x50B761`.
- Limit compare: `+0x508782` (`3D 30 75 00 00`, imm32 at `+0x508783`).
- Init flag: `uint32_t` at `+0xAB8334`; live bone count: `uint32_t` at `+0xAB833C`.

### Static Draw Lists & Sorting
- **DrawList1 (opaque):** static array `+0xAC1F88` (`10000` = `0x2710` cap), count global `+0xACBBE0`, entry `+0x50B1A0`.
  - Cap imm32: `+0x50B1B6`, `+0x50B1C9`.
  - All 4 array base refs: `+0x50B1E3`, `+0x50B1FC`, `+0x50B207`, `+0x50B23E`.
- **DrawList2 (translucent / particles / ribbons):** static array `+0xAB8348` (`10000` cap), count global `+0xACBBF0`, queue `+0xACBBEC`, sort/dispatch entry `+0x50B3A0`.
  - Cap imm32: `+0x50B3A8`, `+0x50B3BB`.
  - All 3 array base refs: `+0x50B3D3`, `+0x50B3EB`, `+0x50B407`.

### Emitter & Ribbon Pipeline (for future FPS / batching work)
- Enqueue to translucent queue (`+0xACBBEC`): `PREM` `+0x50A8F0` (`emitter+80 == 0` empty), `PRE2` `+0x50A970` (`emitter+136 == 0` empty), `RIBB` `+0x50A9F0` (`ribbon+20 == ribbon+16` empty).
- Renderers: `CParticleEmitter2::Render` `+0x4F4630` (quad build `+0x4F44D0`, `SortPrimitivesFarZ` heap `+0x4F38D0`/`+0x4F3930`), `CRibbonEmitter::Render` `+0x7E6460`, `CRibbonEmitter::Update` `+0x7E60F0`.
- `GfxSingletonManager`: tick `+0x4E45A0`, activate/remove `+0x4E46D0`/`+0x4E47A0`; global particle spawn density multiplier `float` at `+0xA86AA8`.

### Verified IAT Slots (`Game.dll`)
- `ijl15.dll!#4` (`ijlRead`): `+0x86D8DC` (sole caller `+0x78B48F` with `IJL_JBUFF_READWHOLEIMAGE = 3`; BLP1 JPEG uses 4-channel raw BGRA with `out_color_space = jpeg_color_space`).
- `Mss32.dll!_AIL_open_digital_driver@16`: `+0x86D928`; `_AIL_close_digital_driver@4`: `+0x86D9A0`; `DIG_MIXER_CHANNELS` preference ID via `_AIL_get_preference@4` / `_AIL_set_preference@8`.
- `Storm.dll!#267` (`SFileOpenFile`): `+0x86D554`; `#268` (`SFileOpenFileEx`): `+0x86D56C` (verified 0 conflicts with `UjAPI.dll` 232–428).

## 3. `UjAPI.dll` (232–428) Compatibility Summary

- **Known conflict:** `AllocBoneMatrices` (`Game.dll+0x508730`) is hooked by UjAPI `405+/428` — guard with prologue check and defer to UjAPI.
- **Verified clean (0 conflicts + 0 `AntiHackEnable*` detections on UjAPI 343):** `g_GxDevice` VB/IB rings, `DrawList1`/`DrawList2` expansion & merge-sort (`+0x50B1A0`/`+0x50B3A0`), `ijlRead` (`+0x86D8DC`), `Mss32` IAT (`+0x86D928`/`+0x86D9A0`), `Storm` IAT (`+0x86D554`/`+0x86D56C`).
- **Enhanced crash logs:** When `126OptFix.mix` v3.0+ is installed, check `Errors\YYYY-MM-DD HH.MM.SS OptFixCrash.txt` first — it already includes normalized `Module+0xRVA` + `IDA 0x6F...`, `Culprit`/`Called via`/`Reason`, 2 GB VA fragmentation, live `DrawList1/2`/`Bones`, and last 24 opened Storm assets.
