#include "mod_crashlog.h"
#include "../core.h"
#include <psapi.h>
#include <cstdarg>
#include <cstdio>
#include <cstring>

namespace OptFix::CrashLog {

    namespace {
        using FnSFileOpenFile   = BOOL (__stdcall *)(const char *name, HANDLE *out);
        using FnSFileOpenFileEx = BOOL (__stdcall *)(HANDLE mpq, const char *name, DWORD scope, HANDLE *out);
        using FnAilGetPref      = int32_t (__stdcall *)(uint32_t pref);

        struct AssetEntry {
            DWORD tick;
            BYTE  ok;
            BYTE  src;   /* 1 = #267, 2 = #268 */
            char  name[122];
        };

        struct ModEntry {
            uintptr_t base;
            uint32_t  size;
            char      name[64];
            char      path[MAX_PATH];
        };

        constexpr uint32_t kAssetRingCap = 24u;
        constexpr size_t   kMaxModules   = 160u;

        AssetEntry    g_assetRing[kAssetRingCap]{};
        volatile LONG g_assetSeq = 0;

        uint8_t                     *g_gameBase        = nullptr;
        FnSFileOpenFile              g_origSFileOpen   = nullptr;
        FnSFileOpenFileEx            g_origSFileOpenEx = nullptr;
        LPTOP_LEVEL_EXCEPTION_FILTER g_prevFilter      = nullptr;
        volatile LONG                g_crashInProgress = 0;

        ModEntry g_mods[kMaxModules]{};
        size_t   g_modCount = 0;

        [[nodiscard]] bool IsReadable(const void *ptr, size_t len) noexcept {
            const auto addr = reinterpret_cast<uintptr_t>(ptr);
            if (addr < 0x10000u) return false;
            MEMORY_BASIC_INFORMATION mbi{};
            if (!::VirtualQuery(ptr, &mbi, sizeof(mbi))) return false;
            if (mbi.State != MEM_COMMIT) return false;
            if (mbi.Protect & (PAGE_NOACCESS | PAGE_GUARD)) return false;
            const uintptr_t end = addr + len;
            return end >= addr && end <= reinterpret_cast<uintptr_t>(mbi.BaseAddress) + mbi.RegionSize;
        }

        [[nodiscard]] bool IsInterestingAssetFail(const char *name) noexcept {
            if (!name || !name[0]) return false;
            if (::_strnicmp(name, "ReplaceableTextures\\TeamColor\\", 30) == 0) return false;
            if (::_strnicmp(name, "ReplaceableTextures\\TeamGlow\\", 29) == 0) return false;
            return true;
        }

        void RecordAsset(const char *name, BOOL ok, BYTE src) noexcept {
            if (reinterpret_cast<uintptr_t>(name) < 0x10000u) return;
            /* Skip TeamColor/TeamGlow .tga probe misses so they don't flood the 24-slot ring */
            if (!ok && !IsInterestingAssetFail(name)) return;
            const LONG idx = ::InterlockedIncrement(&g_assetSeq) - 1;
            AssetEntry &e = g_assetRing[static_cast<uint32_t>(idx) % kAssetRingCap];
            e.tick = ::GetTickCount() - Core::GetStartTick();
            e.ok   = ok ? 1 : 0;
            e.src  = src;
            size_t i = 0;
            for (; i < sizeof(e.name) - 1; ++i) {
                const char c = name[i];
                if (c == '\0') break;
                e.name[i] = (c >= 32 && c < 127) ? c : '?';
            }
            e.name[i] = '\0';
        }

        BOOL __stdcall HookSFileOpenFile(const char *name, HANDLE *out) {
            const BOOL ok = g_origSFileOpen(name, out);
            RecordAsset(name, ok, 1);
            return ok;
        }

        BOOL __stdcall HookSFileOpenFileEx(HANDLE mpq, const char *name, DWORD scope, HANDLE *out) {
            const BOOL ok = g_origSFileOpenEx(mpq, name, scope, out);
            RecordAsset(name, ok, 2);
            return ok;
        }

        void WriteStr(HANDLE h, const char *s) noexcept {
            DWORD w = 0;
            ::WriteFile(h, s, static_cast<DWORD>(std::strlen(s)), &w, nullptr);
        }

        void WriteFmt(HANDLE h, const char *fmt, ...) noexcept {
            char buf[1024];
            va_list ap;
            va_start(ap, fmt);
            std::vsnprintf(buf, sizeof(buf), fmt, ap);
            va_end(ap);
            buf[sizeof(buf) - 1] = '\0';
            WriteStr(h, buf);
        }

        [[nodiscard]] const char *ExcName(DWORD code) noexcept {
            switch (code) {
                case EXCEPTION_ACCESS_VIOLATION:      return "ACCESS_VIOLATION";
                case EXCEPTION_STACK_OVERFLOW:        return "STACK_OVERFLOW";
                case EXCEPTION_INT_DIVIDE_BY_ZERO:    return "INT_DIVIDE_BY_ZERO";
                case EXCEPTION_ILLEGAL_INSTRUCTION:   return "ILLEGAL_INSTRUCTION";
                case EXCEPTION_PRIV_INSTRUCTION:      return "PRIV_INSTRUCTION";
                case EXCEPTION_ARRAY_BOUNDS_EXCEEDED: return "ARRAY_BOUNDS_EXCEEDED";
                case EXCEPTION_IN_PAGE_ERROR:         return "IN_PAGE_ERROR";
                default:                              return "UNKNOWN_EXCEPTION";
            }
        }

        void SnapshotModules() noexcept {
            g_modCount = 0;
            HMODULE hMods[kMaxModules]{};
            DWORD needed = 0;
            if (!::EnumProcessModules(::GetCurrentProcess(), hMods, sizeof(hMods), &needed)) return;
            DWORD cnt = needed / sizeof(HMODULE);
            if (cnt > kMaxModules) cnt = static_cast<DWORD>(kMaxModules);

            for (DWORD i = 0; i < cnt; ++i) {
                MODULEINFO mi{};
                if (!::GetModuleInformation(::GetCurrentProcess(), hMods[i], &mi, sizeof(mi))) continue;
                char full[MAX_PATH]{};
                ::GetModuleFileNameA(hMods[i], full, MAX_PATH);
                const char *baseName = std::strrchr(full, '\\');
                baseName = baseName ? (baseName + 1) : full;

                ModEntry &e = g_mods[g_modCount++];
                e.base = reinterpret_cast<uintptr_t>(mi.lpBaseOfDll);
                e.size = static_cast<uint32_t>(mi.SizeOfImage);
                std::strncpy(e.name, baseName, sizeof(e.name) - 1);
                e.name[sizeof(e.name) - 1] = '\0';
                std::strncpy(e.path, full, sizeof(e.path) - 1);
                e.path[sizeof(e.path) - 1] = '\0';
            }
        }

        bool ResolveAddr(uintptr_t addr, char *out, size_t outCap) noexcept {
            for (size_t i = 0; i < g_modCount; ++i) {
                const ModEntry &m = g_mods[i];
                if (addr >= m.base && addr < m.base + m.size) {
                    const auto rva = static_cast<uint32_t>(addr - m.base);
                    if (::_stricmp(m.name, "Game.dll") == 0) {
                        std::snprintf(out, outCap, "%s+0x%06X (IDA 0x%08X)", m.name, rva, 0x6F000000u + rva);
                    } else {
                        std::snprintf(out, outCap, "%s+0x%06X", m.name, rva);
                    }
                    return true;
                }
            }
            std::snprintf(out, outCap, "0x%08X", static_cast<unsigned>(addr));
            return false;
        }

        [[nodiscard]] bool IsPrintableRawcode(DWORD v, char out[5]) noexcept {
            const unsigned char b[4] = {
                static_cast<unsigned char>((v >> 24) & 0xFF),
                static_cast<unsigned char>((v >> 16) & 0xFF),
                static_cast<unsigned char>((v >> 8) & 0xFF),
                static_cast<unsigned char>(v & 0xFF)
            };
            for (int i = 0; i < 4; ++i) {
                if (b[i] < 0x20 || b[i] > 0x7E) return false;
                out[i] = static_cast<char>(b[i]);
            }
            out[4] = '\0';
            return true;
        }

        void InspectReg(HANDLE h, const char *regName, DWORD val) noexcept {
            char sym[160];
            if (ResolveAddr(static_cast<uintptr_t>(val), sym, sizeof(sym))) {
                WriteFmt(h, "  %s=0x%08lX  (%s)\r\n", regName, static_cast<unsigned long>(val), sym);
                return;
            }
            const auto ptr = reinterpret_cast<const void *>(static_cast<uintptr_t>(val));
            if (IsReadable(ptr, 4)) {
                const uint32_t deref = *static_cast<const uint32_t *>(ptr);
                if (ResolveAddr(static_cast<uintptr_t>(deref), sym, sizeof(sym))) {
                    WriteFmt(h, "  %s=0x%08lX  -> [ptr] vtable=%s\r\n",
                             regName, static_cast<unsigned long>(val), sym);
                    return;
                }
                char str[40];
                bool ok = true;
                int n = 0;
                for (; n < 36; ++n) {
                    const auto chPtr = reinterpret_cast<const unsigned char *>(
                        static_cast<uintptr_t>(val + static_cast<DWORD>(n)));
                    if (!IsReadable(chPtr, 1)) { ok = false; break; }
                    const unsigned char c = *chPtr;
                    if (c == 0) break;
                    if (c < 0x20 || c > 0x7E) { ok = false; break; }
                    str[n] = static_cast<char>(c);
                }
                str[n] = '\0';
                if (ok && n >= 3) {
                    WriteFmt(h, "  %s=0x%08lX  -> \"%s\"\r\n",
                             regName, static_cast<unsigned long>(val), str);
                    return;
                }
                WriteFmt(h, "  %s=0x%08lX  -> [mem] 0x%08X\r\n",
                         regName, static_cast<unsigned long>(val), deref);
                return;
            }
            char rc[5];
            if (IsPrintableRawcode(val, rc)) {
                WriteFmt(h, "  %s=0x%08lX  (rawcode '%s')\r\n",
                         regName, static_cast<unsigned long>(val), rc);
                return;
            }
            WriteFmt(h, "  %s=0x%08lX\r\n", regName, static_cast<unsigned long>(val));
        }

        void AnalyzeVaFragmentation(DWORD &outLargestFreeKb, DWORD &outTotalFreeKb) noexcept {
            DWORD largest = 0, total = 0;
            uintptr_t addr = 0;
            MEMORY_BASIC_INFORMATION mbi{};
            while (addr < 0x7FFF0000u &&
                   ::VirtualQuery(reinterpret_cast<LPCVOID>(addr), &mbi, sizeof(mbi)) == sizeof(mbi)) {
                if (mbi.State == MEM_FREE) {
                    const auto kb = static_cast<DWORD>(mbi.RegionSize / 1024u);
                    total += kb;
                    if (kb > largest) largest = kb;
                }
                const uintptr_t next = reinterpret_cast<uintptr_t>(mbi.BaseAddress) + mbi.RegionSize;
                if (next <= addr) break;
                addr = next;
            }
            outLargestFreeKb = largest;
            outTotalFreeKb   = total;
        }

        [[nodiscard]] bool ContainsCi(const char *hay, const char *needle) noexcept {
            const size_t nlen = std::strlen(needle);
            if (nlen == 0) return true;
            for (const char *p = hay; *p; ++p) {
                if (::_strnicmp(p, needle, nlen) == 0) return true;
            }
            return false;
        }

        [[nodiscard]] bool IsExtCi(const char *name, const char *ext) noexcept {
            const size_t nlen = std::strlen(name);
            const size_t elen = std::strlen(ext);
            return (nlen >= elen) && (::_stricmp(name + nlen - elen, ext) == 0);
        }

        [[nodiscard]] bool IsRelevantModule(const ModEntry &m, uintptr_t faultEip) noexcept {
            if (faultEip >= m.base && faultEip < m.base + m.size) return true;
            const char *n = m.name;
            if (IsExtCi(n, ".mix") || IsExtCi(n, ".asi") ||
                IsExtCi(n, ".m3d") || IsExtCi(n, ".flt") ||
                IsExtCi(n, ".exe")) {
                return true;
            }
            if (::_stricmp(n, "Game.dll") == 0 || ::_stricmp(n, "UjAPI.dll") == 0 ||
                ::_stricmp(n, "Storm.dll") == 0 || ::_stricmp(n, "Mss32.dll") == 0 ||
                ::_stricmp(n, "ijl15.dll") == 0 || ::_stricmp(n, "d3d8.dll") == 0 ||
                ::_stricmp(n, "d3d9.dll") == 0 || ::_stricmp(n, "wfe.dll") == 0) {
                return true;
            }
            const char *wc3Dir = Core::GetPluginDir();
            const size_t dirLen = std::strlen(wc3Dir);
            if (dirLen > 0 && ::_strnicmp(m.path, wc3Dir, dirLen) == 0) return true;
            return ContainsCi(m.path, "UjAPIFiles");
        }

        HANDLE OpenUniqueCrashFile(const SYSTEMTIME &st, char *outPath, size_t outCap) noexcept {
            char errDir[MAX_PATH];
            std::snprintf(errDir, sizeof(errDir), "%sErrors", Core::GetPluginDir());
            ::CreateDirectoryA(errDir, nullptr);

            for (int seq = 0; seq < 100; ++seq) {
                if (seq == 0) {
                    std::snprintf(outPath, outCap, "%s\\%04u-%02u-%02u %02u.%02u.%02u OptFixCrash.txt",
                                  errDir, st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond);
                } else {
                    std::snprintf(outPath, outCap, "%s\\%04u-%02u-%02u %02u.%02u.%02u OptFixCrash_%d.txt",
                                  errDir, st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond, seq + 1);
                }
                HANDLE h = ::CreateFileA(outPath, GENERIC_WRITE, FILE_SHARE_READ,
                                         nullptr, CREATE_NEW, FILE_ATTRIBUTE_NORMAL, nullptr);
                if (h != INVALID_HANDLE_VALUE) return h;
                if (::GetLastError() != ERROR_FILE_EXISTS) break;
            }
            return INVALID_HANDLE_VALUE;
        }

        [[nodiscard]] const char *FindModName(uintptr_t addr) noexcept {
            for (size_t i = 0; i < g_modCount; ++i) {
                if (addr >= g_mods[i].base && addr < g_mods[i].base + g_mods[i].size) {
                    return g_mods[i].name;
                }
            }
            return nullptr;
        }

        bool FindCallerHint(const CONTEXT &ctx, const char *faultMod, char *out, size_t outCap) noexcept {
            auto fp = static_cast<uintptr_t>(ctx.Ebp);
            bool selfMatch = false;
            char selfSym[160]{};

            for (int f = 1; f <= 12 && fp >= 0x10000u && (fp & 3u) == 0; ++f) {
                const auto fpPtr = reinterpret_cast<const uintptr_t *>(fp);
                if (!IsReadable(fpPtr, 8)) break;
                const uintptr_t nextFp = fpPtr[0];
                const uintptr_t retIp  = fpPtr[1];
                if (retIp < 0x10000u) break;

                const char *m = FindModName(retIp);
                if (m && (!faultMod || ::_stricmp(m, faultMod) != 0)) {
                    const bool isUj     = (::_stricmp(m, "UjAPI.dll") == 0);
                    const bool isPlugin = IsExtCi(m, ".mix") || IsExtCi(m, ".asi") || (::_stricmp(m, "wfe.dll") == 0);
                    if (isUj || isPlugin) {
                        char sym[160];
                        ResolveAddr(retIp, sym, sizeof(sym));
                        if (::_stricmp(m, "126OptFix.mix") == 0) {
                            if (!selfMatch) {
                                selfMatch = true;
                                std::snprintf(selfSym, sizeof(selfSym), "%s (frame #%02d)", sym, f);
                            }
                        } else {
                            std::snprintf(out, outCap, "%s (frame #%02d)", sym, f);
                            return true;
                        }
                    }
                }
                if (nextFp <= fp || nextFp - fp > 0x100000u) break;
                fp = nextFp;
            }
            if (selfMatch) {
                std::strncpy(out, selfSym, outCap - 1);
                out[outCap - 1] = '\0';
                return true;
            }
            return false;
        }

        void WriteCrashSummary(HANDLE h, const EXCEPTION_RECORD &er, const CONTEXT &ctx,
                               DWORD vaUsedMb, DWORD vaTotMb, DWORD largestFreeKb, uint32_t bones) noexcept {
            const DWORD code    = er.ExceptionCode;
            const auto  eip     = reinterpret_cast<uintptr_t>(er.ExceptionAddress);
            const char *mod     = FindModName(eip);
            char locSym[160];
            ResolveAddr(eip, locSym, sizeof(locSym));

            const uintptr_t faultOp = (code == EXCEPTION_ACCESS_VIOLATION && er.NumberParameters >= 2)
                ? static_cast<uintptr_t>(er.ExceptionInformation[0]) : 0;
            const uintptr_t faultAddr = (code == EXCEPTION_ACCESS_VIOLATION && er.NumberParameters >= 2)
                ? static_cast<uintptr_t>(er.ExceptionInformation[1]) : 0;

            WriteStr(h, "\r\n--- Crash Summary (Auto-Decoded) ---\r\n");

            if (!mod) {
                WriteFmt(h, "Culprit   : Unknown code address (%s) - corrupted jump/vtable or unloaded module\r\n", locSym);
            } else if (::_stricmp(mod, "Game.dll") == 0) {
                WriteFmt(h, "Culprit   : WC3 Engine (%s)\r\n", locSym);
            } else if (::_stricmp(mod, "UjAPI.dll") == 0) {
                WriteFmt(h, "Culprit   : UjAPI (%s)\r\n", locSym);
            } else if (::_stricmp(mod, "Storm.dll") == 0) {
                WriteFmt(h, "Culprit   : MPQ/Storm (%s)\r\n", locSym);
            } else if (::_stricmp(mod, "Mss32.dll") == 0 || IsExtCi(mod, ".m3d") || IsExtCi(mod, ".flt")) {
                WriteFmt(h, "Culprit   : Audio (%s)\r\n", locSym);
            } else if (::_stricmp(mod, "d3d8.dll") == 0 || ::_stricmp(mod, "d3d9.dll") == 0) {
                WriteFmt(h, "Culprit   : Direct3D (%s)\r\n", locSym);
            } else if (::_stricmp(mod, "ijl15.dll") == 0) {
                WriteFmt(h, "Culprit   : JPEG Decoder (%s)\r\n", locSym);
            } else if (IsExtCi(mod, ".mix") || IsExtCi(mod, ".asi") || ::_stricmp(mod, "wfe.dll") == 0) {
                WriteFmt(h, "Culprit   : Plugin (%s)\r\n", locSym);
            } else {
                WriteFmt(h, "Culprit   : External DLL (%s)\r\n", locSym);
            }

            char caller[192]{};
            bool hasCaller = false;
            if (!mod || ::_stricmp(mod, "Game.dll") == 0 || ::_stricmp(mod, "Storm.dll") == 0 ||
                ::_stricmp(mod, "Mss32.dll") == 0 || ::_stricmp(mod, "d3d8.dll") == 0 ||
                ::_stricmp(mod, "d3d9.dll") == 0 || ::_stricmp(mod, "ijl15.dll") == 0) {
                hasCaller = FindCallerHint(ctx, mod, caller, sizeof(caller));
                if (hasCaller) WriteFmt(h, "Called via: %s\r\n", caller);
            }

            if (vaUsedMb >= 1800) {
                WriteFmt(h, "Reason    : Out of 2 GB virtual memory (%lu / %lu MB used).\r\n",
                         static_cast<unsigned long>(vaUsedMb), static_cast<unsigned long>(vaTotMb));
            } else if (code == EXCEPTION_STACK_OVERFLOW) {
                WriteStr(h, "Reason    : Stack overflow - likely infinite recursion (JASS trigger/damage loop or hook loop).\r\n");
            } else if (code == EXCEPTION_INT_DIVIDE_BY_ZERO) {
                WriteStr(h, "Reason    : Integer division by zero.\r\n");
            } else if (code == EXCEPTION_ILLEGAL_INSTRUCTION) {
                WriteStr(h, "Reason    : Illegal CPU instruction - corrupted code, bad hook, or jump into data.\r\n");
            } else if (code == EXCEPTION_IN_PAGE_ERROR) {
                WriteStr(h, "Reason    : Page read error - disk/pagefile/RAM fault or unreadable mapped file.\r\n");
            } else if (code == EXCEPTION_ACCESS_VIOLATION) {
                const char *opStr = (faultOp == 1) ? "WRITE" : (faultOp == 8) ? "EXEC" : "READ";
                if (faultOp == 8) {
                    if (faultAddr == 0) {
                        WriteStr(h, "Reason    : Call to NULL function pointer (EXEC at 0x00000000).\r\n");
                    } else {
                        WriteFmt(h, "Reason    : Execution violation at 0x%08X - corrupted vtable, bad hook, or freed code.\r\n",
                                 static_cast<unsigned>(faultAddr));
                    }
                } else if (faultAddr == 0) {
                    WriteFmt(h, "Reason    : Direct NULL pointer %s (0x00000000) - missing/destroyed unit, effect, frame, or handle.\r\n",
                             opStr);
                } else if (faultAddr < 0x1000u) {
                    WriteFmt(h, "Reason    : NULL+0x%X pointer %s (0x%08X) - accessing field +0x%X on a destroyed or uncreated object.\r\n",
                             static_cast<unsigned>(faultAddr), opStr,
                             static_cast<unsigned>(faultAddr), static_cast<unsigned>(faultAddr));
                } else if (faultAddr < 0x10000u) {
                    WriteFmt(h, "Reason    : Near-NULL pointer %s (0x%08X) - invalid struct offset or bad handle.\r\n",
                             opStr, static_cast<unsigned>(faultAddr));
                } else if (faultAddr == 0xDEADBEEFu || faultAddr == 0xFEEEFEEEu ||
                           faultAddr == 0xDDDDDDDDu || faultAddr == 0xBAADF00Du ||
                           faultAddr == 0xCCCCCCCCu) {
                    WriteFmt(h, "Reason    : Freed/poisoned memory %s (0x%08X) - use-after-free, uninitialized memory, or test crash.\r\n",
                             opStr, static_cast<unsigned>(faultAddr));
                } else if (faultAddr >= 0x80000000u && vaTotMb <= 2200) {
                    WriteFmt(h, "Reason    : Wild/negative address %s (0x%08X) above 2 GB limit - index overflow or corrupt pointer.\r\n",
                             opStr, static_cast<unsigned>(faultAddr));
                } else {
                    WriteFmt(h, "Reason    : Invalid memory %s at 0x%08X - corrupted object, out-of-bounds access, or stale pointer.\r\n",
                             opStr, static_cast<unsigned>(faultAddr));
                }
            } else {
                WriteFmt(h, "Reason    : Unhandled CPU/OS exception 0x%08lX (%s).\r\n",
                         static_cast<unsigned long>(code), ExcName(code));
            }

            if (vaUsedMb < 1800 && largestFreeKb < 64u * 1024u) {
                WriteFmt(h, "Warning   : Severe 2 GB VA fragmentation (largest contiguous free block is only %lu MB).\r\n",
                         static_cast<unsigned long>(largestFreeKb / 1024u));
            }
            if (bones > Caps::kBoneOld) {
                WriteFmt(h, "Warning   : Bone matrix count (%u) exceeded stock 30,000 limit at crash time.\r\n", bones);
            }

            const DWORD nowTick = ::GetTickCount() - Core::GetStartTick();
            const LONG seq      = g_assetSeq;
            const LONG count    = (seq < static_cast<LONG>(kAssetRingCap)) ? seq : static_cast<LONG>(kAssetRingCap);
            const AssetEntry *newest   = nullptr;
            const AssetEntry *lastFail = nullptr;
            for (LONG i = 0; i < count; ++i) {
                const AssetEntry &e = g_assetRing[static_cast<uint32_t>(seq - 1 - i) % kAssetRingCap];
                if (i == 0 && nowTick >= e.tick && (nowTick - e.tick) <= 3000u) newest = &e;
                if (!lastFail && !e.ok && IsInterestingAssetFail(e.name)) lastFail = &e;
                if (newest && lastFail) break;
            }
            if (newest) {
                WriteFmt(h, "Recent    : [%s, %lums ago] %s\r\n",
                         newest->ok ? "OK" : "FAIL",
                         static_cast<unsigned long>(nowTick - newest->tick),
                         newest->name);
            }
            if (lastFail && lastFail != newest) {
                WriteFmt(h, "Last fail : %s\r\n", lastFail->name);
            }

            if (vaUsedMb >= 1800) {
                WriteStr(h, "Action    : Lower texture/model quality or check map for handle/effect/memory leaks.\r\n");
            } else if (code == EXCEPTION_STACK_OVERFLOW) {
                WriteStr(h, "Action    : Check map triggers for recursive damage/order/unit events.\r\n");
            } else if (mod && ::_stricmp(mod, "UjAPI.dll") == 0) {
                WriteStr(h, "Action    : Send this file to Unryze (UjAPI crash).\r\n");
            } else if (mod && (IsExtCi(mod, ".mix") || IsExtCi(mod, ".asi") || ::_stricmp(mod, "wfe.dll") == 0)) {
                WriteFmt(h, "Action    : Crash happened inside %s - try updating or temporarily removing this plugin.\r\n", mod);
            } else if (mod && (::_stricmp(mod, "Mss32.dll") == 0 || IsExtCi(mod, ".m3d") || IsExtCi(mod, ".flt"))) {
                WriteStr(h, "Action    : Check recently played sound file and Windows audio driver/device.\r\n");
            } else if (mod && (::_stricmp(mod, "d3d8.dll") == 0 || ::_stricmp(mod, "d3d9.dll") == 0)) {
                WriteStr(h, "Action    : Check GPU driver, Alt-Tab device loss, or recently loaded texture/model.\r\n");
            } else if (mod && ::_stricmp(mod, "ijl15.dll") == 0) {
                WriteStr(h, "Action    : Check the Recent asset above for a corrupted BLP/JPEG texture.\r\n");
            } else if (hasCaller) {
                WriteFmt(h, "Action    : Engine fault triggered via %s - share this log with its author/map maker.\r\n", caller);
            } else if (newest) {
                WriteStr(h, "Action    : Check Recent asset above (corrupt .mdx/.blp?) and Call Stack below.\r\n");
            } else {
                WriteStr(h, "Action    : Share this file with the map maker or engine/plugin author (see Call Stack below).\r\n");
            }
        }

        LONG WINAPI CrashFilter(EXCEPTION_POINTERS *ep) {
            if (::InterlockedExchange(&g_crashInProgress, 1) == 0 && ep && ep->ExceptionRecord && ep->ContextRecord) {
                SYSTEMTIME st{};
                ::GetLocalTime(&st);
                char path[MAX_PATH]{};
                HANDLE h = OpenUniqueCrashFile(st, path, sizeof(path));
                if (h != INVALID_HANDLE_VALUE) {
                    SnapshotModules();
                    const EXCEPTION_RECORD &er  = *ep->ExceptionRecord;
                    const CONTEXT          &ctx = *ep->ContextRecord;
                    const DWORD tid             = ::GetCurrentThreadId();
                    const DWORD uptimeSec       = (::GetTickCount() - Core::GetStartTick()) / 1000u;

                    WriteFmt(h, "=== %s | CrashLog v2 (%04u-%02u-%02u %02u:%02u:%02u) ===\r\n",
                             kPluginName, st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond);
                    WriteFmt(h, "File      : %s\r\n", path);

                    char sym[160];
                    ResolveAddr(reinterpret_cast<uintptr_t>(er.ExceptionAddress), sym, sizeof(sym));
                    WriteFmt(h, "Exception : 0x%08lX (%s)\r\n",
                             static_cast<unsigned long>(er.ExceptionCode), ExcName(er.ExceptionCode));
                    WriteFmt(h, "Location  : %s (VA=0x%08X)\r\n",
                             sym, static_cast<unsigned>(reinterpret_cast<uintptr_t>(er.ExceptionAddress)));

                    if (er.ExceptionCode == EXCEPTION_ACCESS_VIOLATION && er.NumberParameters >= 2) {
                        const char *op = (er.ExceptionInformation[0] == 1) ? "WRITE" :
                                         (er.ExceptionInformation[0] == 8) ? "EXEC" : "READ";
                        WriteFmt(h, "Fault     : %s at 0x%08X\r\n", op, static_cast<unsigned>(er.ExceptionInformation[1]));
                    }

                    WriteFmt(h, "Thread    : %lu (%s) | Uptime: %lu s\r\n",
                             static_cast<unsigned long>(tid),
                             (tid == Core::GetMainThreadId()) ? "MAIN THREAD" : "WORKER THREAD",
                             static_cast<unsigned long>(uptimeSec));

                    PROCESS_MEMORY_COUNTERS_EX pmc{};
                    pmc.cb = sizeof(pmc);
                    MEMORYSTATUSEX ms{};
                    ms.dwLength = sizeof(ms);
                    ::GlobalMemoryStatusEx(&ms);
                    const auto vaUsedMb = static_cast<DWORD>((ms.ullTotalVirtual - ms.ullAvailVirtual) / (1024ULL * 1024ULL));
                    const auto vaTotMb  = static_cast<DWORD>(ms.ullTotalVirtual / (1024ULL * 1024ULL));
                    DWORD largestFreeKb = 0, totalFreeKb = 0;
                    AnalyzeVaFragmentation(largestFreeKb, totalFreeKb);
                    DWORD handles = 0;
                    ::GetProcessHandleCount(::GetCurrentProcess(), &handles);
                    const DWORD gdiObj  = ::GetGuiResources(::GetCurrentProcess(), GR_GDIOBJECTS);
                    const DWORD userObj = ::GetGuiResources(::GetCurrentProcess(), GR_USEROBJECTS);

                    const uint32_t bonesHint = (g_gameBase && IsReadable(g_gameBase + Rva::kBoneCount, 4))
                        ? *reinterpret_cast<const uint32_t *>(g_gameBase + Rva::kBoneCount) : 0;
                    WriteCrashSummary(h, er, ctx, vaUsedMb, vaTotMb, largestFreeKb, bonesHint);

                    WriteStr(h, "\r\n--- Memory & 2GB VA Fragmentation ---\r\n");
                    if (::GetProcessMemoryInfo(::GetCurrentProcess(), reinterpret_cast<PROCESS_MEMORY_COUNTERS *>(&pmc), sizeof(pmc))) {
                        WriteFmt(h, "WorkingSet: %lu MB (Peak: %lu MB) | Private: %lu MB\r\n",
                                 static_cast<unsigned long>(pmc.WorkingSetSize / (1024u * 1024u)),
                                 static_cast<unsigned long>(pmc.PeakWorkingSetSize / (1024u * 1024u)),
                                 static_cast<unsigned long>(pmc.PrivateUsage / (1024u * 1024u)));
                    }
                    WriteFmt(h, "Virtual   : %lu / %lu MB | Largest Free Block: %lu MB (%lu KB) | Total Free: %lu MB\r\n",
                             static_cast<unsigned long>(vaUsedMb), static_cast<unsigned long>(vaTotMb),
                             static_cast<unsigned long>(largestFreeKb / 1024u), static_cast<unsigned long>(largestFreeKb),
                             static_cast<unsigned long>(totalFreeKb / 1024u));
                    WriteFmt(h, "Handles   : Kernel=%lu | GDI=%lu | USER=%lu\r\n",
                             static_cast<unsigned long>(handles), static_cast<unsigned long>(gdiObj),
                             static_cast<unsigned long>(userObj));
                    if (vaUsedMb >= 1800) {
                        WriteStr(h, "Verdict   : [CRITICAL] Near 2 GB Out-Of-Memory!\r\n");
                    } else if (largestFreeKb < 64u * 1024u) {
                        WriteStr(h, "Verdict   : [WARNING] Severe 2 GB VA fragmentation (largest contiguous block < 64 MB)!\r\n");
                    } else {
                        WriteStr(h, "Verdict   : OK (no OOM / fragmentation detected)\r\n");
                    }

                    WriteStr(h, "\r\n--- WC3 1.26 Engine State ---\r\n");
                    if (g_gameBase && IsReadable(g_gameBase + Rva::kDl1Count, 4)) {
                        const uint32_t dl1   = *reinterpret_cast<const uint32_t *>(g_gameBase + Rva::kDl1Count);
                        const uint32_t dl2   = IsReadable(g_gameBase + Rva::kDl2Count, 4) ? *reinterpret_cast<const uint32_t *>(g_gameBase + Rva::kDl2Count) : 0;
                        const uint32_t bones = IsReadable(g_gameBase + Rva::kBoneCount, 4) ? *reinterpret_cast<const uint32_t *>(g_gameBase + Rva::kBoneCount) : 0;
                        const uint32_t bInit = IsReadable(g_gameBase + Rva::kBoneInitFlag, 4) ? *reinterpret_cast<const uint32_t *>(g_gameBase + Rva::kBoneInitFlag) : 0;
                        void *gxDev = IsReadable(g_gameBase + Rva::kGxDevGlobal, 4) ? *reinterpret_cast<void *const *>(g_gameBase + Rva::kGxDevGlobal) : nullptr;
                        void *dig   = IsReadable(g_gameBase + Rva::kDigDriver, 4) ? *reinterpret_cast<void *const *>(g_gameBase + Rva::kDigDriver) : nullptr;
                        WriteFmt(h, "DrawList1 : %u | DrawList2: %u\r\n", dl1, dl2);
                        WriteFmt(h, "Bones     : %u (init=%u)%s\r\n", bones, bInit,
                                 (bones > Caps::kBoneOld) ? " [>30k stock limit]" : "");
                        WriteFmt(h, "g_GxDevice: 0x%08X | Mss32 DigDriver: 0x%08X\r\n",
                                 static_cast<unsigned>(reinterpret_cast<uintptr_t>(gxDev)),
                                 static_cast<unsigned>(reinterpret_cast<uintptr_t>(dig)));
                    }
                    if (HMODULE mss = ::GetModuleHandleA("Mss32.dll")) {
                        const auto fnGet = reinterpret_cast<FnAilGetPref>(::GetProcAddress(mss, "_AIL_get_preference@4"));
                        if (fnGet) {
                            WriteFmt(h, "Mss32 Ch  : DIG_MIXER_CHANNELS=%ld\r\n",
                                     static_cast<long>(fnGet(Caps::kMssMixerChId)));
                        }
                    }
                    WriteFmt(h, "Plugins   : UjAPI=%s | 126OptFix=%s\r\n",
                             ::GetModuleHandleA("UjAPI.dll") ? "YES" : "NO",
                             ::GetModuleHandleA("126OptFix.mix") ? "YES" : "NO");

                    WriteFmt(h, "\r\n--- Last %u Assets Opened (newest first) ---\r\n", kAssetRingCap);
                    const LONG seq = g_assetSeq;
                    if (seq <= 0) {
                        WriteStr(h, "  (none recorded)\r\n");
                    } else {
                        const LONG count = (seq < static_cast<LONG>(kAssetRingCap)) ? seq : static_cast<LONG>(kAssetRingCap);
                        for (LONG i = 0; i < count; ++i) {
                            const AssetEntry &e = g_assetRing[static_cast<uint32_t>(seq - 1 - i) % kAssetRingCap];
                            WriteFmt(h, "  [+%6lu.%03lus] %-4s #%s  %s\r\n",
                                     static_cast<unsigned long>(e.tick / 1000u),
                                     static_cast<unsigned long>(e.tick % 1000u),
                                     e.ok ? "OK" : "FAIL",
                                     (e.src == 1) ? "267" : "268",
                                     e.name);
                        }
                    }

                    WriteStr(h, "\r\n--- Registers & Pointer Inspection ---\r\n");
                    WriteFmt(h, "EIP=0x%08lX  ESP=0x%08lX  EBP=0x%08lX  EFLAGS=0x%08lX\r\n",
                             static_cast<unsigned long>(ctx.Eip), static_cast<unsigned long>(ctx.Esp),
                             static_cast<unsigned long>(ctx.Ebp), static_cast<unsigned long>(ctx.EFlags));
                    InspectReg(h, "EAX", ctx.Eax);
                    InspectReg(h, "EBX", ctx.Ebx);
                    InspectReg(h, "ECX", ctx.Ecx);
                    InspectReg(h, "EDX", ctx.Edx);
                    InspectReg(h, "ESI", ctx.Esi);
                    InspectReg(h, "EDI", ctx.Edi);

                    WriteStr(h, "\r\n--- Code Around EIP (EIP-16 .. EIP+16) ---\r\n ");
                    for (int off = -16; off < 16; ++off) {
                        const auto *p = reinterpret_cast<const uint8_t *>(
                            static_cast<uintptr_t>(ctx.Eip + static_cast<DWORD>(off)));
                        if (off == 0) WriteStr(h, " [");
                        if (IsReadable(p, 1)) WriteFmt(h, "%02X", static_cast<unsigned>(*p));
                        else WriteStr(h, "??");
                        WriteStr(h, (off == 0) ? "] " : " ");
                    }
                    WriteStr(h, "\r\n");

                    WriteStr(h, "\r\n--- Call Stack (EBP walk, normalized PE RVA) ---\r\n");
                    ResolveAddr(static_cast<uintptr_t>(ctx.Eip), sym, sizeof(sym));
                    WriteFmt(h, "  #00 %s\r\n", sym);
                    auto fp = static_cast<uintptr_t>(ctx.Ebp);
                    for (int f = 1; f < 24 && fp >= 0x10000u && (fp & 3u) == 0; ++f) {
                        const auto fpPtr = reinterpret_cast<const uintptr_t *>(fp);
                        if (!IsReadable(fpPtr, 8)) break;
                        const uintptr_t nextFp = fpPtr[0];
                        const uintptr_t retIp  = fpPtr[1];
                        if (retIp < 0x10000u) break;
                        ResolveAddr(retIp, sym, sizeof(sym));
                        WriteFmt(h, "  #%02d %s\r\n", f, sym);
                        if (nextFp <= fp || nextFp - fp > 0x100000u) break;
                        fp = nextFp;
                    }

                    WriteStr(h, "\r\n--- Stack Code References (raw ESP scan) ---\r\n");
                    const auto sp = static_cast<uintptr_t>(ctx.Esp);
                    int foundRefs = 0;
                    for (int off = 0; off < 512 && foundRefs < 24; off += 4) {
                        const auto valPtr = reinterpret_cast<const uintptr_t *>(sp + static_cast<uintptr_t>(off));
                        if (!IsReadable(valPtr, 4)) break;
                        if (ResolveAddr(*valPtr, sym, sizeof(sym))) {
                            WriteFmt(h, "  [ESP+0x%03X] %s\r\n", off, sym);
                            ++foundRefs;
                        }
                    }

                    WriteFmt(h, "\r\n--- Relevant Modules (of %u loaded) ---\r\n", static_cast<unsigned>(g_modCount));
                    for (size_t i = 0; i < g_modCount; ++i) {
                        if (IsRelevantModule(g_mods[i], static_cast<uintptr_t>(ctx.Eip))) {
                            WriteFmt(h, "  0x%08X  size=0x%07X  %s\r\n",
                                     static_cast<unsigned>(g_mods[i].base),
                                     static_cast<unsigned>(g_mods[i].size),
                                     g_mods[i].name);
                        }
                    }

                    ::CloseHandle(h);
                }
            }

            if (g_prevFilter) return g_prevFilter(ep);
            return EXCEPTION_CONTINUE_SEARCH;
        }

        int HookStormIat(uint8_t *game) noexcept {
            int hooked = 0;
            auto **slot267 = reinterpret_cast<void **>(game + Rva::kIatSFileOpen);
            if (IsReadable(slot267, sizeof(void *)) && *slot267) {
                g_origSFileOpen = reinterpret_cast<FnSFileOpenFile>(*slot267);
                if (Core::PatchIatExact(slot267, reinterpret_cast<void *>(g_origSFileOpen),
                                        reinterpret_cast<void *>(&HookSFileOpenFile))) {
                    ++hooked;
                }
            }
            auto **slot268 = reinterpret_cast<void **>(game + Rva::kIatSFileOpenEx);
            if (IsReadable(slot268, sizeof(void *)) && *slot268) {
                g_origSFileOpenEx = reinterpret_cast<FnSFileOpenFileEx>(*slot268);
                if (Core::PatchIatExact(slot268, reinterpret_cast<void *>(g_origSFileOpenEx),
                                        reinterpret_cast<void *>(&HookSFileOpenFileEx))) {
                    ++hooked;
                }
            }
            return hooked;
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        g_gameBase = game;
        const int stormHooks = HookStormIat(game);
        g_prevFilter = ::SetUnhandledExceptionFilter(&CrashFilter);
        Core::LogFmt("crashlog: v2 OK (Errors\\YYYY-MM-DD HH.MM.SS OptFixCrash.txt, storm_hooks=%d/2, chained)",
                     stormHooks);
    }

} // namespace OptFix::CrashLog
