#include "mod_fx_cull.h"
#include "../core.h"
#include <cstring>

namespace OptFix::FxCull {

    namespace {
        struct StubWriter {
            uint8_t *cur = nullptr;

            void EmitBytes(const uint8_t *src, size_t n) noexcept {
                std::memcpy(cur, src, n);
                cur += n;
            }

            template <size_t N>
            void Emit(const uint8_t (&bytes)[N]) noexcept {
                EmitBytes(bytes, N);
            }

            void EmitRel32(uintptr_t target) noexcept {
                const int32_t rel = static_cast<int32_t>(target - (reinterpret_cast<uintptr_t>(cur) + 4u));
                std::memcpy(cur, &rel, 4);
                cur += 4;
            }

            void EmitJe(uintptr_t target) noexcept {
                constexpr uint8_t op[2] = { 0x0F, 0x84 };
                Emit(op);
                EmitRel32(target);
            }

            void EmitJmp(uintptr_t target) noexcept {
                constexpr uint8_t op[1] = { 0xE9 };
                Emit(op);
                EmitRel32(target);
            }
        };

        [[nodiscard]] bool InstallJmp6(uint8_t *site, const uint8_t expected[6], const uint8_t *stub) noexcept {
            uint8_t rep[6]{};
            rep[0] = 0xE9;
            const int32_t rel = static_cast<int32_t>(
                reinterpret_cast<uintptr_t>(stub) - (reinterpret_cast<uintptr_t>(site) + 5u));
            std::memcpy(rep + 1, &rel, 4);
            rep[5] = 0x90;
            return Core::PatchBytes(site, expected, rep, 6);
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        constexpr uint8_t kExpPrem[6] = { 0x8B, 0x8F, 0x98, 0x00, 0x00, 0x00 }; /* mov ecx,[edi+0x98] */
        constexpr uint8_t kExpPre2[6] = { 0x8B, 0x8B, 0x98, 0x00, 0x00, 0x00 }; /* mov ecx,[ebx+0x98] */
        constexpr uint8_t kExpRibb[6] = { 0x8B, 0x8F, 0x98, 0x00, 0x00, 0x00 }; /* mov ecx,[edi+0x98] */

        uint8_t *sitePrem = game + Rva::kPremLoopHead;
        uint8_t *sitePre2 = game + Rva::kPre2LoopHead;
        uint8_t *siteRibb = game + Rva::kRibbLoopHead;

        const bool okPrem = (std::memcmp(sitePrem, kExpPrem, 6) == 0);
        const bool okPre2 = (std::memcmp(sitePre2, kExpPre2, 6) == 0);
        const bool okRibb = (std::memcmp(siteRibb, kExpRibb, 6) == 0);

        if (!okPrem && !okPre2 && !okRibb) {
            Core::LogLine("fx_cull: skipped (all 3 enqueue signatures mismatched)");
            return;
        }

        auto *mem = static_cast<uint8_t *>(
            ::VirtualAlloc(nullptr, 256, MEM_COMMIT | MEM_RESERVE, PAGE_EXECUTE_READWRITE));
        if (!mem) {
            Core::LogLine("fx_cull: VirtualAlloc failed");
            return;
        }

        StubWriter w{ mem };
        int patched = 0;

        if (okPrem) {
            uint8_t *stub = w.cur;
            constexpr uint8_t kCmpPrem[4] = { 0x83, 0x7B, 0x50, 0x00 };
            w.Emit(kCmpPrem);
            w.EmitJe(reinterpret_cast<uintptr_t>(game + Rva::kPremLoopNext));
            w.EmitBytes(kExpPrem, 6);
            w.EmitJmp(reinterpret_cast<uintptr_t>(sitePrem + 6));
            if (InstallJmp6(sitePrem, kExpPrem, stub)) patched++;
        }

        if (okPre2) {
            uint8_t *stub = w.cur;
            constexpr uint8_t kLoadTest[4] = { 0x8B, 0x0F, 0x85, 0xC9 };
            constexpr uint8_t kCmpPre2[7]  = { 0x83, 0xB9, 0x88, 0x00, 0x00, 0x00, 0x00 };
            const uintptr_t skipTarget = reinterpret_cast<uintptr_t>(game + Rva::kPre2LoopNext);
            w.Emit(kLoadTest);
            w.EmitJe(skipTarget);
            w.Emit(kCmpPre2);
            w.EmitJe(skipTarget);
            w.EmitBytes(kExpPre2, 6);
            w.EmitJmp(reinterpret_cast<uintptr_t>(sitePre2 + 6));
            if (InstallJmp6(sitePre2, kExpPre2, stub)) patched++;
        }

        if (okRibb) {
            uint8_t *stub = w.cur;
            constexpr uint8_t kCmpRibb[6] = { 0x8B, 0x43, 0x14, 0x3B, 0x43, 0x10 };
            w.Emit(kCmpRibb);
            w.EmitJe(reinterpret_cast<uintptr_t>(game + Rva::kRibbLoopNext));
            w.EmitBytes(kExpRibb, 6);
            w.EmitJmp(reinterpret_cast<uintptr_t>(siteRibb + 6));
            if (InstallJmp6(siteRibb, kExpRibb, stub)) patched++;
        }

        ::FlushInstructionCache(::GetCurrentProcess(), mem, 256);
        DWORD oldProt = 0;
        ::VirtualProtect(mem, 256, PAGE_EXECUTE_READ, &oldProt);

        Core::LogFmt("fx_cull: empty emitter/ribbon culling OK (%d/3: PREM=%d PRE2=%d RIBB=%d)",
                     patched, okPrem ? 1 : 0, okPre2 ? 1 : 0, okRibb ? 1 : 0);
    }

} // namespace OptFix::FxCull
