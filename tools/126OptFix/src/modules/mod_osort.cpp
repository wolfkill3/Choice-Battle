#include "mod_osort.h"
#include "../core.h"
#include <cstring>

namespace OptFix::OSort {

    namespace {
        using FnQsort = void (__cdecl    *)(void *base, size_t num, size_t size, void *comp);
        using FnDl1Le = int  (__fastcall *)(void *a, void *b);

        FnQsort  g_origQsort   = nullptr;
        void    *g_expectedCmp = nullptr;
        FnDl1Le  g_dl1Le       = nullptr;
        void   **g_scratch     = nullptr;

        [[nodiscard]] inline bool Less(void *a, void *b) noexcept {
            return (a != b) && (g_dl1Le(b, a) == 0);
        }

        void MergeSort(void **base, size_t n, void **scratch) noexcept {
            if (n <= 1) return;

            for (size_t start = 0; start < n; start += 32) {
                const size_t end = (start + 32 < n) ? (start + 32) : n;
                for (size_t i = start + 1; i < end; ++i) {
                    void *key = base[i];
                    size_t j = i;
                    while (j > start && Less(key, base[j - 1])) {
                        base[j] = base[j - 1];
                        --j;
                    }
                    base[j] = key;
                }
            }
            if (n <= 32) return;

            void **src = base;
            void **dst = scratch;

            for (size_t width = 32; width < n; width <<= 1) {
                for (size_t left = 0; left < n; left += (width << 1)) {
                    const size_t mid = left + width;
                    if (mid >= n) {
                        std::memcpy(dst + left, src + left, (n - left) * sizeof(void *));
                        break;
                    }
                    const size_t right = (left + (width << 1) < n) ? (left + (width << 1)) : n;

                    if (!Less(src[mid], src[mid - 1])) {
                        std::memcpy(dst + left, src + left, (right - left) * sizeof(void *));
                        continue;
                    }

                    size_t i = left, j = mid, k = left;
                    while (i < mid && j < right) {
                        dst[k++] = Less(src[j], src[i]) ? src[j++] : src[i++];
                    }
                    while (i < mid)   dst[k++] = src[i++];
                    while (j < right) dst[k++] = src[j++];
                }
                void **tmp = src;
                src = dst;
                dst = tmp;
            }

            if (src != base) {
                std::memcpy(base, src, n * sizeof(void *));
            }
        }

        void __cdecl HookQsort(void *base, size_t count, size_t size, void *comp) {
            if (base && size == sizeof(void *) &&
                comp == g_expectedCmp &&
                count <= static_cast<size_t>(Caps::kDrawListNew) &&
                g_scratch && g_dl1Le) {
                MergeSort(static_cast<void **>(base), count, g_scratch);
                return;
            }
            if (g_origQsort) g_origQsort(base, count, size, comp);
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        const uint32_t cmpVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDl1Comparator));
        const uint32_t iatVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kIatQsort));

        const bool okSite =
            (game[Rva::kDl1PushCmp] == 0x68 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1PushCmp + 1) == cmpVa) &&
            (game[Rva::kDl1PushSize] == 0x6A && game[Rva::kDl1PushSize + 1] == 0x04) &&
            (game[Rva::kDl1Ref2Op] == 0x68) &&
            (game[Rva::kDl1CallQsort] == 0xFF && game[Rva::kDl1CallQsort + 1] == 0x15 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kDl1CallQsort + 2) == iatVa);

        const bool okCmp =
            (game[Rva::kDl1Comparator + 0x0C] == 0xE8 &&
             *reinterpret_cast<const int32_t *>(game + Rva::kDl1Comparator + 0x0D) == -0x2C1);

        if (!okSite || !okCmp) {
            Core::LogLine("osort: skipped (DrawList1 qsort/comparator signature mismatch)");
            return;
        }

        g_origQsort = *reinterpret_cast<FnQsort *>(game + Rva::kIatQsort);
        g_scratch   = Core::GetSharedSortScratch();
        if (!g_origQsort || !g_scratch) {
            Core::LogLine("osort: skipped (qsort IAT or scratch unavailable)");
            return;
        }

        g_expectedCmp = reinterpret_cast<void *>(static_cast<uintptr_t>(cmpVa));
        g_dl1Le       = reinterpret_cast<FnDl1Le>(game + Rva::kDl1LessCore);

        uint8_t *callSite = game + Rva::kDl1CallQsort;
        uint8_t expected[6]{ 0xFF, 0x15 };
        std::memcpy(expected + 2, &iatVa, 4);

        const int32_t rel = static_cast<int32_t>(
            reinterpret_cast<uintptr_t>(&HookQsort) - (reinterpret_cast<uintptr_t>(callSite) + 5u));
        uint8_t replacement[6]{ 0xE8 };
        std::memcpy(replacement + 1, &rel, 4);
        replacement[5] = 0x90;

        if (Core::PatchBytes(callSite, expected, replacement, 6)) {
            Core::LogFmt("osort: DrawList1 opaque stable merge sort OK (max %u items, shared 1MB scratch)",
                         Caps::kDrawListNew);
        } else {
            Core::LogLine("osort: patch failed");
        }
    }

} // namespace OptFix::OSort
