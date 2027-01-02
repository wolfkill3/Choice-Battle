#include "mod_psort.h"
#include "../core.h"
#include <cstring>

namespace OptFix::PSort {

    namespace {
        struct DrawList2Elem {
            uint32_t kind;   /* +0x00 */
            int32_t  prio;   /* +0x04 (ascending) */
            float    dist;   /* +0x08 (descending: far-to-near) */
        };

        using FnQsort = void (__cdecl *)(void *base, size_t num, size_t size, void *comp);

        FnQsort         g_origQsort   = nullptr;
        void           *g_expectedCmp = nullptr;
        DrawList2Elem **g_scratch     = nullptr;

        [[nodiscard]] inline bool Less(const DrawList2Elem *a, const DrawList2Elem *b) noexcept {
            if (a->prio != b->prio) return a->prio < b->prio;
            return a->dist > b->dist;
        }

        void MergeSort(DrawList2Elem **base, size_t n, DrawList2Elem **scratch) noexcept {
            if (n <= 1) return;

            for (size_t start = 0; start < n; start += 32) {
                const size_t end = (start + 32 < n) ? (start + 32) : n;
                for (size_t i = start + 1; i < end; ++i) {
                    DrawList2Elem *key = base[i];
                    size_t j = i;
                    while (j > start && Less(key, base[j - 1])) {
                        base[j] = base[j - 1];
                        --j;
                    }
                    base[j] = key;
                }
            }
            if (n <= 32) return;

            DrawList2Elem **src = base;
            DrawList2Elem **dst = scratch;

            for (size_t width = 32; width < n; width <<= 1) {
                for (size_t left = 0; left < n; left += (width << 1)) {
                    const size_t mid = left + width;
                    if (mid >= n) {
                        std::memcpy(dst + left, src + left, (n - left) * sizeof(DrawList2Elem *));
                        break;
                    }
                    const size_t right = (left + (width << 1) < n) ? (left + (width << 1)) : n;

                    if (!Less(src[mid], src[mid - 1])) {
                        std::memcpy(dst + left, src + left, (right - left) * sizeof(DrawList2Elem *));
                        continue;
                    }

                    size_t i = left, j = mid, k = left;
                    while (i < mid && j < right) {
                        dst[k++] = Less(src[j], src[i]) ? src[j++] : src[i++];
                    }
                    while (i < mid)   dst[k++] = src[i++];
                    while (j < right) dst[k++] = src[j++];
                }
                DrawList2Elem **tmp = src;
                src = dst;
                dst = tmp;
            }

            if (src != base) {
                std::memcpy(base, src, n * sizeof(DrawList2Elem *));
            }
        }

        void __cdecl HookQsort(void *base, size_t count, size_t size, void *comp) {
            if (base && size == sizeof(DrawList2Elem *) &&
                comp == g_expectedCmp &&
                count <= static_cast<size_t>(Caps::kDrawListNew) &&
                g_scratch) {
                MergeSort(static_cast<DrawList2Elem **>(base), count, g_scratch);
                return;
            }
            if (g_origQsort) g_origQsort(base, count, size, comp);
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        const uint32_t cmpVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDl2Comparator));
        const uint32_t iatVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kIatQsort));

        const bool okSite =
            (game[Rva::kDl2PushCmp] == 0x68 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2PushCmp + 1) == cmpVa) &&
            (game[Rva::kDl2PushSize] == 0x6A && game[Rva::kDl2PushSize + 1] == 0x04) &&
            (game[Rva::kDl2Ref2Op] == 0x68) &&
            (game[Rva::kDl2CallQsort] == 0xFF && game[Rva::kDl2CallQsort + 1] == 0x15 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl2CallQsort + 2) == iatVa);

        if (!okSite) {
            Core::LogLine("psort: skipped (DrawList2 qsort call site signature mismatch)");
            return;
        }

        g_origQsort = *reinterpret_cast<FnQsort *>(game + Rva::kIatQsort);
        g_scratch   = reinterpret_cast<DrawList2Elem **>(Core::GetSharedSortScratch());
        if (!g_origQsort || !g_scratch) {
            Core::LogLine("psort: skipped (qsort IAT or scratch unavailable)");
            return;
        }

        g_expectedCmp = reinterpret_cast<void *>(static_cast<uintptr_t>(cmpVa));

        uint8_t *callSite = game + Rva::kDl2CallQsort;
        uint8_t expected[6]{ 0xFF, 0x15 };
        std::memcpy(expected + 2, &iatVa, 4);

        const int32_t rel = static_cast<int32_t>(
            reinterpret_cast<uintptr_t>(&HookQsort) - (reinterpret_cast<uintptr_t>(callSite) + 5u));
        uint8_t replacement[6]{ 0xE8 };
        std::memcpy(replacement + 1, &rel, 4);
        replacement[5] = 0x90;

        if (Core::PatchBytes(callSite, expected, replacement, 6)) {
            Core::LogFmt("psort: DrawList2 translucent stable merge sort OK (max %u items, shared 1MB scratch)",
                         Caps::kDrawListNew);
        } else {
            Core::LogLine("psort: patch failed");
        }
    }

} // namespace OptFix::PSort
