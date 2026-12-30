#include "mod_fx_batch.h"
#include "../core.h"
#include <cstring>

namespace OptFix::FxBatch {

    namespace {
        enum class DrawKind : uint32_t {
            Geoset = 0,
            Prem   = 1,
            Pre2   = 2,
            Ribbon = 3,
            Custom = 4,
            Func   = 5
        };

        struct DrawList2Item {
            DrawKind kind;   /* +0x00 */
            int32_t  prio;   /* +0x04 */
            float    dist;   /* +0x08 */
            void    *obj;    /* +0x0C */
            uint32_t arg1;   /* +0x10 */
            uint32_t arg2;   /* +0x14 */
        };

        struct GxMat {
            uint8_t bytes[24];

            [[nodiscard]] bool Equals(const GxMat &other) const noexcept {
                return std::memcmp(bytes, other.bytes, sizeof(bytes)) == 0;
            }
        };

        struct ParticleEmitter2 {
            static constexpr uint32_t kFlagHead       = 0x004u;
            static constexpr uint32_t kFlagTail       = 0x008u;
            static constexpr uint32_t kFlagModelSpace = 0x200u;
            static constexpr uint32_t kVertexStride   = 36u;

            [[nodiscard]] uint32_t ActiveCount() const noexcept {
                return *reinterpret_cast<const uint32_t *>(Raw() + 0x88);
            }
            [[nodiscard]] uint32_t Flags() const noexcept {
                return *reinterpret_cast<const uint32_t *>(Raw() + 0x194);
            }
            [[nodiscard]] uint32_t QuadsPerParticle() const noexcept {
                const uint32_t f = Flags();
                return ((f & kFlagHead) ? 1u : 0u) + ((f & kFlagTail) ? 1u : 0u);
            }
            [[nodiscard]] bool IsModelSpace() const noexcept {
                return (Flags() & kFlagModelSpace) != 0u;
            }
            [[nodiscard]] const GxMat &Material() const noexcept {
                return *reinterpret_cast<const GxMat *>(Raw() + 0x16C);
            }
            [[nodiscard]] const void *ModelMatrix() const noexcept {
                return Raw() + 0x198;
            }
            void SetLockedBuffers(void *vtx, void *idx) noexcept {
                *reinterpret_cast<void **>(RawMut() + 0xA0) = vtx;
                *reinterpret_cast<void **>(RawMut() + 0xA4) = idx;
            }

        private:
            [[nodiscard]] const uint8_t *Raw() const noexcept { return reinterpret_cast<const uint8_t *>(this); }
            [[nodiscard]] uint8_t       *RawMut() noexcept    { return reinterpret_cast<uint8_t *>(this); }
        };

        using FnGxMat        = void  (__fastcall *)(void *mat);
        using FnGxU32        = void  (__fastcall *)(uint32_t val);
        using FnGxPrimLock   = void  (__fastcall *)(uint32_t totalVtx, uint32_t fmt, uint32_t totalIdx,
                                                    void **outVtx, void **outIdx);
        using FnGxPrimUnlock = void  (__cdecl    *)();
        using FnMat43Mul     = void *(__fastcall *)(void *out, const void *matA, const void *matB);
        using FnObjRender    = void  (__thiscall *)(void *obj);
        using FnPre2Build    = void  (__thiscall *)(void *em, const void *viewMat, uint32_t vtxPerP, uint32_t idxPerP);
        using FnDl2PostItem  = void  (__stdcall  *)(uint32_t zero);

        struct EngineBindings {
            uint8_t       *game          = nullptr;
            FnGxMat        gxGetWorld    = nullptr;
            FnGxMat        gxGetView     = nullptr;
            FnGxMat        gxSetWorld    = nullptr;
            FnGxMat        gxSetView     = nullptr;
            FnGxU32        gxSetBlend    = nullptr;
            FnGxU32        gxSetFormat   = nullptr;
            FnGxMat        gxSetMaterial = nullptr;
            FnGxPrimLock   gxPrimLock    = nullptr;
            FnGxPrimUnlock gxPrimUnlock  = nullptr;
            FnMat43Mul     mat43Mul      = nullptr;
            FnObjRender    premRender    = nullptr;
            FnObjRender    pre2Render    = nullptr;
            FnObjRender    ribbRender    = nullptr;
            FnPre2Build    pre2BuildQuad = nullptr;
            FnDl2PostItem  dl2PostItem   = nullptr;
            void          *case0Fn       = nullptr;
            void          *case4Fn       = nullptr;
        };

        EngineBindings g_eng{};

        constexpr float kIdentity43[12] = {
            1.0f, 0.0f, 0.0f, 0.0f,
            0.0f, 1.0f, 0.0f, 0.0f,
            0.0f, 0.0f, 1.0f, 0.0f
        };

        inline void CallCase0(void *obj) noexcept {
            void *fn = g_eng.case0Fn;
            __asm__ __volatile__(
                "pushl %%edi\n\t"
                "movl  0x14(%%eax), %%edi\n\t"
                "calll *%%edx\n\t"
                "popl  %%edi\n\t"
                : "+a"(obj)
                : "d"(fn)
                : "ecx", "memory", "cc"
            );
        }

        inline void CallCase4(void *obj) noexcept {
            void *fn = g_eng.case4Fn;
            __asm__ __volatile__(
                "pushl %%esi\n\t"
                "movl  %%eax, %%esi\n\t"
                "calll *%%edx\n\t"
                "popl  %%esi\n\t"
                : "+a"(obj)
                : "d"(fn)
                : "ecx", "memory", "cc"
            );
        }

        inline void CallCase5(void *fnPtr, uint32_t arg1, uint32_t arg2) noexcept {
            __asm__ __volatile__(
                "calll *%%eax\n\t"
                : "+a"(fnPtr), "+c"(arg1), "+d"(arg2)
                :
                : "memory", "cc"
            );
        }

        void ApplyPre2RunState() noexcept {
            g_eng.gxSetWorld(const_cast<float *>(kIdentity43));
            g_eng.gxSetView(const_cast<float *>(kIdentity43));
            g_eng.gxSetBlend(0);
            g_eng.gxSetFormat(3);
        }

        void RenderPre2Batch(DrawList2Item **arr, uint32_t start, uint32_t end,
                             uint32_t totalVtx, uint32_t totalIdx,
                             const GxMat &mat, const float savedView[12]) noexcept {
            uint8_t *viewMatBuf = g_eng.game + Rva::kPre2ViewMatBuf;
            float    tmpMat[12];

            g_eng.gxSetMaterial(const_cast<GxMat *>(&mat));
            void *vtxPtr = nullptr;
            void *idxPtr = nullptr;
            g_eng.gxPrimLock(totalVtx, 3u, totalIdx, &vtxPtr, &idxPtr);

            if (vtxPtr && idxPtr) {
                uint32_t curVtx = 0u;
                uint32_t curIdx = 0u;

                for (uint32_t k = start; k < end; ++k) {
                    auto *em = static_cast<ParticleEmitter2 *>(arr[k]->obj);
                    if (!em) continue;
                    const uint32_t cnt = em->ActiveCount();
                    const uint32_t qpp = em->QuadsPerParticle();
                    if (cnt == 0u || qpp == 0u) continue;

                    const uint32_t vpp   = qpp * 4u;
                    const uint32_t ipp   = qpp * 6u;
                    const uint32_t emVtx = cnt * vpp;
                    const uint32_t emIdx = cnt * ipp;

                    const void *srcMat = em->IsModelSpace()
                        ? g_eng.mat43Mul(tmpMat, em->ModelMatrix(), savedView)
                        : static_cast<const void *>(savedView);
                    std::memcpy(viewMatBuf, srcMat, 48);

                    em->SetLockedBuffers(
                        static_cast<uint8_t *>(vtxPtr) + curVtx * ParticleEmitter2::kVertexStride,
                        static_cast<uint16_t *>(idxPtr) + curIdx);
                    g_eng.pre2BuildQuad(em, viewMatBuf, vpp, ipp);
                    em->SetLockedBuffers(nullptr, nullptr);

                    if (curVtx > 0u) {
                        auto *dstIdx = static_cast<uint16_t *>(idxPtr) + curIdx;
                        const auto base = static_cast<uint16_t>(curVtx);
                        for (uint32_t m = 0u; m < emIdx; ++m) {
                            dstIdx[m] = static_cast<uint16_t>(dstIdx[m] + base);
                        }
                    }
                    curVtx += emVtx;
                    curIdx += emIdx;
                }
            }

            g_eng.gxPrimUnlock();
        }

        void RenderPre2Run(DrawList2Item **arr, uint32_t start, uint32_t end) noexcept {
            if (end - start == 1u) {
                g_eng.pre2Render(arr[start]->obj);
                g_eng.dl2PostItem(0);
                return;
            }

            float savedWorld[12];
            float savedView[12];
            g_eng.gxGetWorld(savedWorld);
            g_eng.gxGetView(savedView);
            ApplyPre2RunState();

            uint32_t i = start;
            while (i < end) {
                auto *em0 = static_cast<ParticleEmitter2 *>(arr[i]->obj);
                const uint32_t cnt0 = em0 ? em0->ActiveCount() : 0u;
                const uint32_t qpp0 = em0 ? em0->QuadsPerParticle() : 0u;
                if (cnt0 == 0u || qpp0 == 0u) {
                    ++i;
                    continue;
                }

                const uint32_t vtx0 = cnt0 * qpp0 * 4u;
                const uint32_t idx0 = cnt0 * qpp0 * 6u;

                if (vtx0 > Caps::kFxBatchMaxVtx) {
                    g_eng.gxSetWorld(savedWorld);
                    g_eng.gxSetView(savedView);
                    g_eng.pre2Render(em0);
                    ApplyPre2RunState();
                    ++i;
                    continue;
                }

                uint32_t batchEnd = i + 1u;
                uint32_t totalVtx = vtx0;
                uint32_t totalIdx = idx0;
                const GxMat &mat0 = em0->Material();

                while (batchEnd < end) {
                    auto *em = static_cast<ParticleEmitter2 *>(arr[batchEnd]->obj);
                    const uint32_t cnt = em ? em->ActiveCount() : 0u;
                    const uint32_t qpp = em ? em->QuadsPerParticle() : 0u;
                    if (cnt == 0u || qpp == 0u) {
                        ++batchEnd;
                        continue;
                    }
                    if (!mat0.Equals(em->Material())) break;
                    const uint32_t vtx = cnt * qpp * 4u;
                    const uint32_t idx = cnt * qpp * 6u;
                    if (totalVtx + vtx > Caps::kFxBatchMaxVtx) break;
                    totalVtx += vtx;
                    totalIdx += idx;
                    ++batchEnd;
                }

                RenderPre2Batch(arr, i, batchEnd, totalVtx, totalIdx, mat0, savedView);
                i = batchEnd;
            }

            g_eng.gxSetWorld(savedWorld);
            g_eng.gxSetView(savedView);
            g_eng.dl2PostItem(0);
        }

        extern "C" void __stdcall __attribute__((used)) fx_batch_dispatch_dl2() noexcept {
            const uint32_t count = *reinterpret_cast<const uint32_t *>(g_eng.game + Rva::kDl2SortedCount);
            if (count == 0u) return;

            auto **arr = *reinterpret_cast<DrawList2Item ***>(g_eng.game + Rva::kDl2Ref3Op + 3);
            if (!arr) return;

            uint32_t i = 0u;
            while (i < count) {
                DrawList2Item *it = arr[i];
                if (!it) {
                    g_eng.dl2PostItem(0);
                    ++i;
                    continue;
                }
                if (it->kind == DrawKind::Pre2) {
                    uint32_t runEnd = i + 1u;
                    while (runEnd < count && arr[runEnd] && arr[runEnd]->kind == DrawKind::Pre2) {
                        ++runEnd;
                    }
                    RenderPre2Run(arr, i, runEnd);
                    i = runEnd;
                    continue;
                }

                switch (it->kind) {
                    case DrawKind::Geoset: CallCase0(it->obj); break;
                    case DrawKind::Prem:   g_eng.premRender(it->obj); break;
                    case DrawKind::Ribbon: g_eng.ribbRender(it->obj); break;
                    case DrawKind::Custom: CallCase4(it->obj); break;
                    case DrawKind::Func:   CallCase5(it->obj, it->arg1, it->arg2); break;
                    default: break;
                }
                g_eng.dl2PostItem(0);
                ++i;
            }
        }

        void __attribute__((naked)) HookDl2DispatchEntry() {
            __asm__ __volatile__(
                "call _fx_batch_dispatch_dl2@0\n\t"
                "pop  %%ebx\n\t"
                "ret\n\t"
                ::: "memory"
            );
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        const uint32_t countVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDl2SortedCount));
        uint8_t *site = game + Rva::kDl2LoopCheck;

        uint8_t expected[6]{ 0x39, 0x1D };
        std::memcpy(expected + 2, &countVa, 4);

        if (std::memcmp(site, expected, 6) != 0) {
            Core::LogLine("fx_batch: skipped (DrawList2 loop check signature mismatch)");
            return;
        }

        g_eng.game          = game;
        g_eng.gxGetWorld    = reinterpret_cast<FnGxMat>(game + Rva::kGxGetWorld);
        g_eng.gxGetView     = reinterpret_cast<FnGxMat>(game + Rva::kGxGetView);
        g_eng.gxSetWorld    = reinterpret_cast<FnGxMat>(game + Rva::kGxSetWorld);
        g_eng.gxSetView     = reinterpret_cast<FnGxMat>(game + Rva::kGxSetView);
        g_eng.gxSetBlend    = reinterpret_cast<FnGxU32>(game + Rva::kGxSetBlend);
        g_eng.gxSetFormat   = reinterpret_cast<FnGxU32>(game + Rva::kGxSetFormat);
        g_eng.gxSetMaterial = reinterpret_cast<FnGxMat>(game + Rva::kGxSetMaterial);
        g_eng.gxPrimLock    = reinterpret_cast<FnGxPrimLock>(game + Rva::kGxPrimLock);
        g_eng.gxPrimUnlock  = reinterpret_cast<FnGxPrimUnlock>(game + Rva::kGxPrimUnlock);
        g_eng.mat43Mul      = reinterpret_cast<FnMat43Mul>(game + Rva::kMat43Mul);
        g_eng.premRender    = reinterpret_cast<FnObjRender>(game + Rva::kDl2Case1Fn);
        g_eng.pre2Render    = reinterpret_cast<FnObjRender>(game + Rva::kDl2Case2Fn);
        g_eng.ribbRender    = reinterpret_cast<FnObjRender>(game + Rva::kDl2Case3Fn);
        g_eng.pre2BuildQuad = reinterpret_cast<FnPre2Build>(game + Rva::kPre2BuildQuad);
        g_eng.dl2PostItem   = reinterpret_cast<FnDl2PostItem>(game + Rva::kDl2PostItemFn);
        g_eng.case0Fn       = static_cast<void *>(game + Rva::kDl2Case0Fn);
        g_eng.case4Fn       = static_cast<void *>(game + Rva::kDl2Case4Fn);

        const int32_t rel = static_cast<int32_t>(
            reinterpret_cast<uintptr_t>(&HookDl2DispatchEntry) - (reinterpret_cast<uintptr_t>(site) + 5u));
        uint8_t replacement[6]{ 0xE9 };
        std::memcpy(replacement + 1, &rel, 4);
        replacement[5] = 0x90;

        if (Core::PatchBytes(site, expected, replacement, 6)) {
            Core::LogFmt("fx_batch: PRE2 run-batching OK (SetTransform hoist + same-material merge, max %u vtx)",
                         Caps::kFxBatchMaxVtx);
        } else {
            Core::LogLine("fx_batch: patch failed");
        }
    }

} // namespace OptFix::FxBatch
