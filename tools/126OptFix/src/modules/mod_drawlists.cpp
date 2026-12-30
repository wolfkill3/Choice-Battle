#include "mod_drawlists.h"
#include "../core.h"
#include <cstring>

namespace OptFix::DrawLists {

    void Install(uint8_t *game) noexcept {
        const uint32_t orig1 = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDl1Array));
        const uint32_t orig2 = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDl2Array));

        const bool ok1 =
            (game[Rva::kDl1CmpOp] == 0x81 && game[Rva::kDl1CmpOp + 1] == 0xF9 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1CmpOp + 2) == Caps::kDrawListOld) &&
            (game[Rva::kDl1MovOp] == 0xB9 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1MovOp + 1) == Caps::kDrawListOld) &&
            (game[Rva::kDl1Ref1Op] == 0x89 && game[Rva::kDl1Ref1Op + 1] == 0x14 &&
             game[Rva::kDl1Ref1Op + 2] == 0x85 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1Ref1Op + 3) == orig1) &&
            (game[Rva::kDl1Ref2Op] == 0x68 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1Ref2Op + 1) == orig1) &&
            (game[Rva::kDl1Ref3Op] == 0xA1 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1Ref3Op + 1) == orig1) &&
            (game[Rva::kDl1Ref4Op] == 0x8B && game[Rva::kDl1Ref4Op + 1] == 0x2C &&
             game[Rva::kDl1Ref4Op + 2] == 0x8D &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1Ref4Op + 3) == orig1);

        const bool ok2 =
            (game[Rva::kDl2CmpOp] == 0x81 && game[Rva::kDl2CmpOp + 1] == 0xF9 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2CmpOp + 2) == Caps::kDrawListOld) &&
            (game[Rva::kDl2MovOp] == 0xB9 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2MovOp + 1) == Caps::kDrawListOld) &&
            (game[Rva::kDl2Ref1Op] == 0x89 && game[Rva::kDl2Ref1Op + 1] == 0x14 &&
             game[Rva::kDl2Ref1Op + 2] == 0x85 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2Ref1Op + 3) == orig2) &&
            (game[Rva::kDl2Ref2Op] == 0x68 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2Ref2Op + 1) == orig2) &&
            (game[Rva::kDl2Ref3Op] == 0x8B && game[Rva::kDl2Ref3Op + 1] == 0x04 &&
             game[Rva::kDl2Ref3Op + 2] == 0x9D &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2Ref3Op + 3) == orig2);

        if (ok1) {
            void *buf1 = ::VirtualAlloc(nullptr, static_cast<size_t>(Caps::kDrawListNew) * sizeof(void *),
                                        MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            if (buf1) {
                std::memcpy(buf1, reinterpret_cast<const void *>(static_cast<uintptr_t>(orig1)),
                            static_cast<size_t>(Caps::kDrawListOld) * sizeof(void *));
                const uint32_t new1 = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(buf1));
                int c = 0;
                c += Core::PatchU32(game + Rva::kDl1CmpOp + 2,  Caps::kDrawListOld, Caps::kDrawListNew) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl1MovOp + 1,  Caps::kDrawListOld, Caps::kDrawListNew) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl1Ref1Op + 3, orig1, new1) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl1Ref2Op + 1, orig1, new1) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl1Ref3Op + 1, orig1, new1) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl1Ref4Op + 3, orig1, new1) ? 1 : 0;
                if (c == 6) {
                    Core::LogFmt("drawlists: DrawList1 opaque (%u->%u, 1MB VirtualAlloc) OK (6/6)",
                                 Caps::kDrawListOld, Caps::kDrawListNew);
                } else {
                    Core::LogLine("drawlists: DrawList1 partial patch failure");
                }
            } else {
                Core::LogLine("drawlists: DrawList1 VirtualAlloc failed");
            }
        } else {
            Core::LogLine("drawlists: DrawList1 skipped (signature mismatch)");
        }

        if (ok2) {
            void *buf2 = ::VirtualAlloc(nullptr, static_cast<size_t>(Caps::kDrawListNew) * sizeof(void *),
                                        MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            if (buf2) {
                std::memcpy(buf2, reinterpret_cast<const void *>(static_cast<uintptr_t>(orig2)),
                            static_cast<size_t>(Caps::kDrawListOld) * sizeof(void *));
                const uint32_t new2 = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(buf2));
                int c = 0;
                c += Core::PatchU32(game + Rva::kDl2CmpOp + 2,  Caps::kDrawListOld, Caps::kDrawListNew) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl2MovOp + 1,  Caps::kDrawListOld, Caps::kDrawListNew) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl2Ref1Op + 3, orig2, new2) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl2Ref2Op + 1, orig2, new2) ? 1 : 0;
                c += Core::PatchU32(game + Rva::kDl2Ref3Op + 3, orig2, new2) ? 1 : 0;
                if (c == 5) {
                    Core::LogFmt("drawlists: DrawList2 translucent (%u->%u, 1MB VirtualAlloc) OK (5/5)",
                                 Caps::kDrawListOld, Caps::kDrawListNew);
                } else {
                    Core::LogLine("drawlists: DrawList2 partial patch failure");
                }
            } else {
                Core::LogLine("drawlists: DrawList2 VirtualAlloc failed");
            }
        } else {
            Core::LogLine("drawlists: DrawList2 skipped (signature mismatch)");
        }
    }

} // namespace OptFix::DrawLists
