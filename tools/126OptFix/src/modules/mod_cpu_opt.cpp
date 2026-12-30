#include "mod_cpu_opt.h"
#include "../core.h"

namespace OptFix::CpuOpt {

    namespace {
        constexpr int   kProcessPowerThrottling       = 4;
        constexpr ULONG kThrottleExecutionSpeed       = 0x1u;
        constexpr ULONG kThrottleIgnoreTimerRes       = 0x4u;

        struct PowerThrottlingState {
            ULONG version;
            ULONG controlMask;
            ULONG stateMask;
        };

        struct CpuSetInfo {
            DWORD   size;
            DWORD   type;
            DWORD   id;
            WORD    group;
            BYTE    logicalProcessorIndex;
            BYTE    coreIndex;
            BYTE    lastLevelCacheIndex;
            BYTE    numaNodeIndex;
            BYTE    efficiencyClass;
            BYTE    allFlags;
            DWORD   reserved;
            DWORD64 allocationTag;
        };

        using FnSetProcessInformation      = BOOL (WINAPI *)(HANDLE, int, LPVOID, DWORD);
        using FnGetSystemCpuSetInformation = BOOL (WINAPI *)(void *, ULONG, PULONG, HANDLE, ULONG);
        using FnSetThreadSelectedCpuSets   = BOOL (WINAPI *)(HANDLE, const ULONG *, ULONG);

        template <typename Fn>
        [[nodiscard]] Fn ResolveKernel32(const char *name) noexcept {
            HMODULE k32 = ::GetModuleHandleA("kernel32.dll");
            return k32 ? reinterpret_cast<Fn>(::GetProcAddress(k32, name)) : nullptr;
        }

        [[nodiscard]] bool DisablePowerThrottling(HANDLE proc) noexcept {
            const auto fn = ResolveKernel32<FnSetProcessInformation>("SetProcessInformation");
            if (!fn) return false;

            PowerThrottlingState full{ 1u, kThrottleExecutionSpeed | kThrottleIgnoreTimerRes, 0u };
            if (fn(proc, kProcessPowerThrottling, &full, sizeof(full))) return true;

            PowerThrottlingState win10{ 1u, kThrottleExecutionSpeed, 0u };
            return fn(proc, kProcessPowerThrottling, &win10, sizeof(win10)) != FALSE;
        }

        void ConfigureCoreAffinity(HANDLE thread, HANDLE proc, Report &rep) noexcept {
            const auto fnGet = ResolveKernel32<FnGetSystemCpuSetInformation>("GetSystemCpuSetInformation");
            const auto fnSet = ResolveKernel32<FnSetThreadSelectedCpuSets>("SetThreadSelectedCpuSets");
            if (!fnGet || !fnSet) return;

            ULONG reqLen = 0;
            fnGet(nullptr, 0, &reqLen, proc, 0);
            if (reqLen == 0 || reqLen > 65536) return;

            auto *buf = static_cast<uint8_t *>(::VirtualAlloc(nullptr, reqLen, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE));
            if (!buf) return;

            if (fnGet(buf, reqLen, &reqLen, proc, 0)) {
                BYTE firstEff = 0, firstLlc = 0, maxEff = 0;
                bool haveFirst = false;

                for (ULONG off = 0; off + 24 <= reqLen; ) {
                    const auto *cs = reinterpret_cast<const CpuSetInfo *>(buf + off);
                    if (cs->size == 0) break;
                    if (cs->type == 0) {
                        rep.totalCpuSets++;
                        if (!haveFirst) {
                            firstEff  = cs->efficiencyClass;
                            firstLlc  = cs->lastLevelCacheIndex;
                            maxEff    = cs->efficiencyClass;
                            haveFirst = true;
                        } else {
                            if (cs->efficiencyClass != firstEff) rep.isHybridCpu = true;
                            if (cs->lastLevelCacheIndex != firstLlc) rep.isMultiCcdCpu = true;
                            if (cs->efficiencyClass > maxEff) maxEff = cs->efficiencyClass;
                        }
                    }
                    off += cs->size;
                }

                if (rep.isHybridCpu || rep.isMultiCcdCpu) {
                    ULONG ids[128];
                    ULONG nIds = 0;
                    BYTE chosenLlc = 0xFF;

                    for (ULONG off = 0; off + 24 <= reqLen && nIds < 128; ) {
                        const auto *cs = reinterpret_cast<const CpuSetInfo *>(buf + off);
                        if (cs->size == 0) break;
                        if (cs->type == 0 && cs->efficiencyClass == maxEff) {
                            if (chosenLlc == 0xFF) chosenLlc = cs->lastLevelCacheIndex;
                            if (!rep.isMultiCcdCpu || cs->lastLevelCacheIndex == chosenLlc) {
                                ids[nIds++] = cs->id;
                            }
                        }
                        off += cs->size;
                    }

                    if (nIds > 0 && fnSet(thread, ids, nIds)) {
                        rep.pinnedCoreCount = static_cast<uint32_t>(nIds);
                    }
                }
            }

            ::VirtualFree(buf, 0, MEM_RELEASE);
        }
    } // namespace

    void Install() noexcept {
        const HANDLE proc   = ::GetCurrentProcess();
        const HANDLE thread = ::GetCurrentThread();

        Report rep{};
        rep.processPrioritySet = (::SetPriorityClass(proc, ABOVE_NORMAL_PRIORITY_CLASS) != FALSE);
        rep.threadPrioritySet  = (::SetThreadPriority(thread, THREAD_PRIORITY_ABOVE_NORMAL) != FALSE);
        rep.ecoQosDisabled     = DisablePowerThrottling(proc);
        ConfigureCoreAffinity(thread, proc, rep);

        Core::LogFmt("cpu_opt: OK (prio=%d/%d, ecoqos_off=%d, cpusets=%u, hybrid=%d, multi_ccd=%d, pinned=%u)",
                     rep.processPrioritySet ? 1 : 0, rep.threadPrioritySet ? 1 : 0,
                     rep.ecoQosDisabled ? 1 : 0, rep.totalCpuSets,
                     rep.isHybridCpu ? 1 : 0, rep.isMultiCcdCpu ? 1 : 0, rep.pinnedCoreCount);
    }

} // namespace OptFix::CpuOpt
