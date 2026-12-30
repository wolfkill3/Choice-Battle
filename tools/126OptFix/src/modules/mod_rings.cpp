#include "mod_rings.h"
#include "../core.h"

namespace OptFix::Rings {

    namespace {
        [[nodiscard]] bool IsVbIbInUse(const uint8_t *game) noexcept {
            const auto *dev = *reinterpret_cast<uint8_t *const *>(game + Rva::kGxDevGlobal);
            if (!dev) return false;
            const auto *vbib = reinterpret_cast<const uint32_t *>(dev + Rva::kGxDevVbIbOff);
            for (int i = 0; i < 7; ++i) {
                if (vbib[i] != 0u) return true;
            }
            return false;
        }

        void PatchSkinningRings(uint8_t *game) noexcept {
            const uint32_t gxDevAddr = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kGxDevGlobal));

            const bool okGx =
                (game[Rva::kGxDevStoreCode + 0] == 0xE8 &&
                 game[Rva::kGxDevStoreCode + 1] == 0x76 &&
                 game[Rva::kGxDevStoreCode + 2] == 0x33 &&
                 game[Rva::kGxDevStoreCode + 3] == 0x00 &&
                 game[Rva::kGxDevStoreCode + 4] == 0x00 &&
                 game[Rva::kGxDevStoreCode + 5] == 0xA3 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kGxDevStoreCode + 6) == gxDevAddr &&
                 game[Rva::kGxDevStoreCode + 10] == 0xEB);

            const bool okVb =
                (game[Rva::kVbCmpOp] == 0x81 && game[Rva::kVbCmpOp + 1] == 0xF9 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kVbCmpOp + 2) == Caps::kVbOld) &&
                (game[Rva::kVbPush1Op] == 0x68 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kVbPush1Op + 1) == Caps::kVbOld) &&
                (game[Rva::kVbPush2Op] == 0x68 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kVbPush2Op + 1) == Caps::kVbOld);

            const bool okIb =
                (game[Rva::kIbCmpOp] == 0x81 && game[Rva::kIbCmpOp + 1] == 0xFA &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kIbCmpOp + 2) == Caps::kIbOld) &&
                (game[Rva::kIbPush1Op] == 0x68 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kIbPush1Op + 1) == Caps::kIbOld) &&
                (game[Rva::kIbPush2Op] == 0x68 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kIbPush2Op + 1) == Caps::kIbOld);

            if (!okGx || !okVb || !okIb) {
                Core::LogLine("rings: skinning VB/IB skipped (signature mismatch)");
                return;
            }
            if (IsVbIbInUse(game)) {
                Core::LogLine("rings: skinning VB/IB skipped (g_GxDevice VB/IB already allocated)");
                return;
            }

            int patched = 0;
            patched += Core::PatchU32(game + Rva::kVbCmpOp + 2,   Caps::kVbOld, Caps::kVbNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kVbPush1Op + 1, Caps::kVbOld, Caps::kVbNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kVbPush2Op + 1, Caps::kVbOld, Caps::kVbNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kIbCmpOp + 2,   Caps::kIbOld, Caps::kIbNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kIbPush1Op + 1, Caps::kIbOld, Caps::kIbNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kIbPush2Op + 1, Caps::kIbOld, Caps::kIbNew) ? 1 : 0;

            if (patched == 6) {
                Core::LogFmt("rings: skinning VB (0x%X->0x%X) & IB (0x%X->0x%X) OK (6/6)",
                             Caps::kVbOld, Caps::kVbNew, Caps::kIbOld, Caps::kIbNew);
            } else {
                Core::LogLine("rings: skinning VB/IB partial patch failure");
            }
        }

        void PatchBoneMatrixRing(uint8_t *game) noexcept {
            /* Guard against UjAPI 405+/428 which detours AllocBoneMatrices (0x508730) */
            const bool boneUnhooked =
                (game[Rva::kBoneAllocFn + 0] == 0x56 &&
                 game[Rva::kBoneAllocFn + 1] == 0x8B &&
                 game[Rva::kBoneAllocFn + 2] == 0xF1 &&
                 game[Rva::kBoneAllocFn + 3] == 0x85 &&
                 game[Rva::kBoneAllocFn + 4] == 0xF6);

            if (!boneUnhooked) {
                Core::LogLine("rings: bone matrix ring skipped (0x508730 already hooked, e.g. UjAPI 405+/428)");
                return;
            }

            const bool okBone =
                (game[Rva::kBoneInitFn] == 0x68 &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kBoneInitFn + 1) == Caps::kBoneOld) &&
                (game[Rva::kBoneLimitCmp] == 0x3D &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kBoneLimitCmp + 1) == Caps::kBoneOld) &&
                (game[Rva::kBoneFlushCmp] == 0x3D &&
                 *reinterpret_cast<const uint32_t *>(game + Rva::kBoneFlushCmp + 1) == Caps::kBoneFlushOld);

            if (!okBone) {
                Core::LogLine("rings: bone matrix ring skipped (signature mismatch)");
                return;
            }

            int patched = 0;
            patched += Core::PatchU32(game + Rva::kBoneInitFn + 1,   Caps::kBoneOld,      Caps::kBoneNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kBoneLimitCmp + 1, Caps::kBoneOld,      Caps::kBoneNew) ? 1 : 0;
            patched += Core::PatchU32(game + Rva::kBoneFlushCmp + 1, Caps::kBoneFlushOld, Caps::kBoneFlushNew) ? 1 : 0;

            if (patched != 3) {
                Core::LogLine("rings: bone matrix ring partial patch failure");
                return;
            }

            const uint32_t alreadyInit = *reinterpret_cast<const uint32_t *>(game + Rva::kBoneInitFlag);
            if (alreadyInit != 0u) {
                using FnInitBone = void (__cdecl *)();
                reinterpret_cast<FnInitBone>(game + Rva::kBoneInitFn)();
                Core::LogFmt("rings: bone matrix ring (%u->%u, flush %u->%u) OK + resized live (3/3)",
                             Caps::kBoneOld, Caps::kBoneNew, Caps::kBoneFlushOld, Caps::kBoneFlushNew);
            } else {
                Core::LogFmt("rings: bone matrix ring (%u->%u, flush %u->%u) OK (deferred init, 3/3)",
                             Caps::kBoneOld, Caps::kBoneNew, Caps::kBoneFlushOld, Caps::kBoneFlushNew);
            }
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        PatchSkinningRings(game);
        PatchBoneMatrixRing(game);
    }

} // namespace OptFix::Rings
