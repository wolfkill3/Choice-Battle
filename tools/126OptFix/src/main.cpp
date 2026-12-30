#include "core.h"
#include "modules/mod_crashlog.h"
#include "modules/mod_rings.h"
#include "modules/mod_drawlists.h"
#include "modules/mod_osort.h"
#include "modules/mod_psort.h"
#include "modules/mod_fx_cull.h"
#include "modules/mod_fx_batch.h"
#include "modules/mod_jpeg.h"
#include "modules/mod_audio.h"
#include "modules/mod_audio_ch.h"
#include "modules/mod_cpu_opt.h"
#include "modules/mod_timer.h"
#include "modules/mod_noghost.h"
#include "modules/mod_cursor_lock.h"
#include <cstdio>

/* =========================================================================
 * Entry point (DllMain) — 126OptFix.mix v3.1 (Pure C++20 Modular Release)
 *   - Every module lives in its own paired .h / .cpp under src/modules/.
 *   - Pins module in memory so Mss32.dll does not unload it.
 *   - Per-PID mutex prevents double initialization in the same WC3 process.
 *   - Strict PE version gate restricts Game.dll patches to 1.26.0.6401 only.
 *   - Zero UCRT dependency (msvcrt.dll only): Win7 SP0 through Win11.
 * ========================================================================= */
namespace {
    HANDLE g_instanceMutex = nullptr;
}

extern "C" BOOL WINAPI DllMain(HINSTANCE hInst, DWORD reason, LPVOID) {
    using namespace OptFix;

    if (reason == DLL_PROCESS_ATTACH) {
        ::DisableThreadLibraryCalls(hInst);

        /* Pin DLL in memory so Mss32.dll does not unload it after DllMain */
        HMODULE hSelf = nullptr;
        ::GetModuleHandleExA(GET_MODULE_HANDLE_EX_FLAG_PIN | GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS,
                             reinterpret_cast<LPCSTR>(&DllMain), &hSelf);

        Config cfg{};
        Core::InitPathsAndConfig(hInst, cfg);
        Core::LogLine(kVersionStr);

        /* Prevent double initialization inside the same WC3 process */
        char mutexName[64];
        std::snprintf(mutexName, sizeof(mutexName), "Local\\126OptFix_%lu",
                      static_cast<unsigned long>(::GetCurrentProcessId()));
        g_instanceMutex = ::CreateMutexA(nullptr, FALSE, mutexName);
        if (g_instanceMutex && ::GetLastError() == ERROR_ALREADY_EXISTS) {
            Core::LogLine("guard: skipped (already initialized in this process)");
            return TRUE;
        }

        HMODULE gameMod = ::GetModuleHandleA("Game.dll");
        if (!gameMod) {
            Core::LogLine("Game.dll not found - aborting");
            return TRUE;
        }
        auto *game = reinterpret_cast<uint8_t *>(gameMod);

        if (!Core::VerifyGame126Pe(game)) {
            return TRUE;
        }

        SYSTEM_INFO si{};
        ::GetSystemInfo(&si);
        if (reinterpret_cast<uintptr_t>(si.lpMaximumApplicationAddress) >= 0x80000001u) {
            Core::LogLine("sthigh: disabled by design (WC3 1.26 TSList int32_t safety)");
        } else {
            Core::LogLine("sthigh: skipped (LAA=OFF, standard 2GB mode)");
        }

        /* 1. CrashLog v2 first so any later crash is captured */
        if (cfg.crashlog)    CrashLog::Install(game);
        else                 Core::LogLine("crashlog: disabled by 126OptFix.ini");

        /* 2. Engine, render & particle/emitter optimizations */
        if (cfg.rings)       Rings::Install(game);
        else                 Core::LogLine("rings: disabled by 126OptFix.ini");

        if (cfg.drawlists)   DrawLists::Install(game);
        else                 Core::LogLine("drawlists: disabled by 126OptFix.ini");

        if (cfg.osort)       OSort::Install(game);
        else                 Core::LogLine("osort: disabled by 126OptFix.ini");

        if (cfg.psort)       PSort::Install(game);
        else                 Core::LogLine("psort: disabled by 126OptFix.ini");

        if (cfg.fx_cull)     FxCull::Install(game);
        else                 Core::LogLine("fx_cull: disabled by 126OptFix.ini");

        if (cfg.fx_batch)    FxBatch::Install(game);
        else                 Core::LogLine("fx_batch: disabled by 126OptFix.ini");

        if (cfg.jpeg)        Jpeg::Install(game);
        else                 Core::LogLine("jpeg: disabled by 126OptFix.ini");

        /* 3. Audio recovery & mixer channels */
        if (cfg.audio)       Audio::Install(game);
        else                 Core::LogLine("audio: disabled by 126OptFix.ini");

        if (cfg.audio_ch)    AudioCh::Install();
        else                 Core::LogLine("audio_ch: disabled by 126OptFix.ini");

        /* 4. OS / CPU / Window optimizations */
        if (cfg.cpu_opt)     CpuOpt::Install();
        else                 Core::LogLine("cpu_opt: disabled by 126OptFix.ini");

        if (cfg.timer)       Timer::Install();
        else                 Core::LogLine("timer: disabled by 126OptFix.ini");

        if (cfg.noghost)     NoGhost::Install();
        else                 Core::LogLine("noghost: disabled by 126OptFix.ini");

        if (cfg.cursor_lock) CursorLock::Install();
        else                 Core::LogLine("cursor_lock: disabled (default; set cursor_lock=1 in 126OptFix.ini)");
    } else if (reason == DLL_PROCESS_DETACH) {
        Timer::Shutdown();
    }
    return TRUE;
}
