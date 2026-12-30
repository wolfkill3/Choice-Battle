# 126OptFix — Roadmap & Future Optimization Ideas

This directory stores the clean **pure C++20 (zero-UCRT)** source code of `126OptFix.mix` v3.1 for **Warcraft III 1.26.0.6401** (`build 6401`, compatible with stock 1.26, WFE, UjAPI 232–428, and Win7 SP0–Win11).

Current binary (v3.1, 14 modules): `SHA-256 E518D2E1763898F8BF6B82E05F0CD54EB258608986F91CBF8D1E9D29DA826199`.

## Hard Constraints (Do Not Violate)

- **No `sthigh` / LAA (> 2 GB VA):** WC3 1.26 (and 1.28.5, confirmed by Unryze) uses signed `int32_t` negative-address sentinels in `TSList`.
- **Zero-UCRT:** Keep linking solely against `msvcrt.dll` (`msvcrt.def`), `KERNEL32.dll`, `USER32.dll`, and `ole32.dll` (`-std=c++20 -fno-exceptions -fno-rtti`).
- **No desync-risking JASS hooks:** Do **not** attempt JASS handle/string garbage collection or JASS-JIT inside `.mix` — removing leaked handles/strings locally or altering `float32` math breaks multiplayer determinism and conflicts with UjAPI native overrides.
- **No conflicts with `UjAPI` `232..428`:** Always verify target RVAs across available `UjAPI.dll` binaries before adding a new hook (especially `AllocBoneMatrices` at `Game.dll+0x508730`).

---

## Planned Future Tasks (Safe, Client-Side Only)

### 1. Memory Reduction (Mitigating 2 GB VA OOM)

- [ ] **Optional HD BLP Texture Downscaling (`tex_max_size=512` in `126OptFix.ini`, OFF by default):**
  - Intercept/downsample BLP1 JPEG (and optionally paletted/DXT) textures larger than `512×512` (e.g., `1024×1024`, `2048×2048` HD packs) directly during decode in `mod_jpeg.cpp` / texture loader.
  - Expected savings: **~200–500 MB** of 2 GB virtual address space on heavy custom packs with **0% desync risk** (slight sharpness reduction only when enabled).
- [ ] **`GfxSingletonManager` Storm-heap churn fix (`Game.dll+0x4F4020`):**
  - Replace the random `1/32` buffer free/re-allocation when `activeCount == 0` with deferred cleanup or buffer reuse to reduce `Storm` critical-section contention and 2 GB VA fragmentation in long matches (60+ min).

### 2. Additional Lossless FPS Optimizations

- [ ] **`fx_batch` Stage 3 — Additive window grouping (`src/modules/mod_fx_batch.cpp`):**
  - Within contiguous runs of additive (`SRCALPHA + ONE` / `ONE + ONE`) `CParticleEmitter2` with Z-write disabled, group emitters by `CGxMat` pointer/hash even when interleaved by depth.
  - Collapses e.g. 120 interleaved additive spell emitters across 8 textures into **8 draw calls** (15× API overhead reduction on D3D8 / DXVK-Vulkan / dgVoodoo2).
- [ ] **`CRibbonEmitter::Render` active slice & batching (`Game.dll+0x7E6460`):**
  - Upload only active segments (`tail..head`, `2 * (activeEdges + 1)` vertices) instead of the entire ring buffer every frame.
  - Replace `PrimVertexPtrs + PrimIndexPtrs + Draw` with direct `PrimLock` / `PrimUnlock` + same-material cross-ribbon batching.
- [ ] **Skip `SortPrimitivesFarZ` on additive `PRE2` emitters (`Game.dll+0x4F44D0`):**
  - When a model accidentally sets both `SortPrimitivesFarZ` (`flags & 0x10`) and `Additive`/`AddAlpha`, skip the binary heap (`0x4F38D0`/`0x4F3930`) completely — zero visual change.
- [ ] **External shared `RadixSort` scratch for non-additive `SortPrimitivesFarZ`:**
  - Replace per-emitter binary heap allocations (`this+0x3C`) with one main-thread scratch buffer and insertion/radix sort.
- [ ] **Terrain height cache (`GetLocationZ`):**
  - Optional read-through cache for repeated height queries on static terrain cells (verify no desync with terrain deformations first!).

### 3. Minor Code Cleanup

- [ ] Silence the single `-Wunused-result` warning on the IAT rollback call in `src/modules/mod_audio.cpp:181` (cast to `(void)`).
- [ ] Keep `mod_audio_ch` / `mod_rings` / `mod_fx_cull` / `mod_fx_batch` documented in [wc3-reverse-engineering](../../.agents/plugins/wc3-jass/skills/wc3-reverse-engineering/references/engine-render-internals.md).
- [ ] Optional: live `-opengl` smoke test confirming all non-`CGxDeviceD3d` modules initialize cleanly.

---

## Reference Notes (Not Recommended)

- **JASS Handle/String GC in `.mix`:** Unsafe — causes instant multiplayer desyncs if only some clients run the plugin. Fix leaks directly in `war3map.j`.
- **JASS-JIT in `.mix`:** High conflict risk with UjAPI native overrides and WC3 deterministic software `float32`.
