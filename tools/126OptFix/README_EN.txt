126OptFix.mix v3.1 — Unified Optimization & Diagnostics for Warcraft III 1.26.0.6401
====================================================================================

Compatibility:
- Warcraft III 1.26.0.6401 (stock, WFE, UjAPI 232-428, UjAPI AntiHack: 0 detections)
- Backends: Direct3D 8, Vulkan (DXVK / d3d8to9+DXVK), OpenGL (-opengl)
- Windows 7 SP0 - Windows 11 (zero UCRT / no VC++ Redistributable required)
  Imports only system DLLs: msvcrt.dll, KERNEL32.dll, USER32.dll, ole32.dll
- Auto-disables safely on WC3 1.27 / 1.28.5 via PE verification.
- SHA-256 (126OptFix.mix v3.1):
  E518D2E1763898F8BF6B82E05F0CD54EB258608986F91CBF8D1E9D29DA826199

Installation:
1. Copy 126OptFix.mix into your Warcraft III root folder (next to war3.exe).
2. Remove older 126OptFixEx.mix or jnfix.mix if present.
3. Optionally create 126OptFix.ini next to the .mix to toggle individual modules.
4. Check 126OptFix.log after launch to confirm all modules initialized cleanly.

Included Modules (14, 100% lossless, zero desyncs):
1. rings — Expands skinning and bone matrix buffers:
   - Vertex ring: 0x4000 -> 0x10000 (CGxDeviceD3d / D3D8 / Vulkan)
   - Index ring:  0xC000 -> 0x60000 (guarded by g_GxDevice)
   - Bone matrices: 30,000 -> 174,762 (flush 15,000 -> 87,381, live resize;
     auto-defers on UjAPI 405+/428 dynamic bone growth).
2. drawlists — DrawList1 (opaque) & DrawList2 (translucent): 10,000 -> 262,144.
3. osort — Stable merge sort for DrawList1 (shared 1 MB scratch).
4. psort — Stable merge sort for DrawList2 (shared 1 MB scratch).
5. fx_cull [NEW v3.1] — Skips empty PREM / PRE2 / RIBB before DrawList2 enqueue.
   Shrinks translucent queue by 40-60% with zero visual changes.
6. fx_batch [NEW v3.1] — Cross-emitter CParticleEmitter2 run-batching in DrawList2:
   - Hoists SetWorld/SetView=Identity, BlendMode=0, Format=3 once per PRE2 run.
   - Coalesces adjacent PRE2 sharing identical 24-byte CGxMat into a single
     PrimLock -> DrawIndexedPrimitive (up to 16,384 verts, exact 1:1 draw order).
7. jpeg — Faster BLP1 JPEG decoding via 32-bit SIMD libjpeg-turbo 3.2.2 (IAT hook
   on ijlRead with overflow/stall guards and safe fallback).
8. audio — Auto-recovers Mss32.dll when the default Windows playback device changes.
9. audio_ch — Raises DIG_MIXER_CHANNELS: 64 -> 128.
10. cpu_opt — ABOVE_NORMAL priority, disables Win11 EcoQoS/Power Throttling, and
    soft-pins main thread to P-cores / 1st CCD (Intel hybrid & 2-CCD AMD Ryzen).
11. crashlog v2 — Unique crash reports in Errors\YYYY-MM-DD HH.MM.SS OptFixCrash.txt:
    - Auto-Decoded Crash Summary (Culprit, Called via, Reason, Recent, Action)
    - 2 GB VA fragmentation, Handles/GDI/USER, live engine state (DrawList/Bones)
    - Last 24 Storm.dll #267/#268 assets (TeamColor/TeamGlow spam filtered)
    - Smart register inspection, EIP bytes, normalized PE RVA + IDA stack, clean modules
12. timer — High-resolution 1 ms Windows timer (winmm!timeBeginPeriod).
13. noghost — DisableProcessWindowsGhosting (no white 'Not Responding' freeze).
14. cursor_lock — Clips cursor to game window (OFF by default; cursor_lock=1 in .ini).

Why sthigh (>2 GB) and LAA are NOT included:
Intentionally disabled. WC3 1.26 (and 1.28.5) uses signed int32_t negative-address
sentinels in TSList, making LAA (>2 GB) unsafe.

FPS Benchmarks (Stock 1.26 vs 126OptFix v3.1, main 3D render pass):
Test 1 — Emitters & FX (10 heroes, 200 -> 900 emitters + bursts):
- Phase 1 (200 emitters):   Avg 44.8 -> 91.3 FPS (+104%) | 1% Low 16.3 -> 41.0 (+151%)
- Phase 2 (500 emitters):   Avg 24.2 -> 53.3 FPS (+121%) | 1% Low  9.4 -> 24.9 (+165%)
- Phase 3 (900 emitters):   Avg 23.2 -> 40.9 FPS ( +76%) | 1% Low  6.5 -> 17.8 (+175%)
- Overall:                  Avg 28.7 -> 58.5 FPS (+104%) | 1% Low  7.1 -> 20.3 (+188%)

Test 2 — Models + bones + emitters (300 -> 480 units + 740 emitters, 41k bones):
- Phase 1 (300 units):      Avg 11.6 -> 34.5 FPS (+198%) | 1% Low  6.5 -> 23.1 (+255%)
- Phase 2 (+380 emitters):  Avg  6.3 -> 18.5 FPS (+195%) | 1% Low  5.3 -> 14.6 (+176%)
- Phase 3 (480u + 740e):    Avg  6.1 -> 10.9 FPS ( +79%) | 1% Low  4.3 ->  8.6 (+102%)
  (stock: exploded geometry >30k bones; v3.1: all 41,009 bones rendered cleanly)
- Overall:                  Avg  7.7 -> 20.1 FPS (+162%) | 1% Low  4.3 ->  9.1 (+111%)

Memory overhead: ~9-13 MB WorkingSet (<1% of 2 GB cap), zero leaks.
