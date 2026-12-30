#include "mod_timer.h"
#include "../core.h"

namespace OptFix::Timer {

    namespace {
        using FnTimePeriod = UINT (WINAPI *)(UINT uPeriod);

        FnTimePeriod g_fnEnd  = nullptr;
        bool         g_active = false;
    }

    void Install() noexcept {
        HMODULE winmm = ::GetModuleHandleA("winmm.dll");
        if (!winmm) winmm = ::LoadLibraryA("winmm.dll");
        if (!winmm) {
            Core::LogLine("timer: skipped (winmm.dll unavailable)");
            return;
        }

        const auto fnBegin = reinterpret_cast<FnTimePeriod>(::GetProcAddress(winmm, "timeBeginPeriod"));
        g_fnEnd            = reinterpret_cast<FnTimePeriod>(::GetProcAddress(winmm, "timeEndPeriod"));
        if (!fnBegin) {
            Core::LogLine("timer: skipped (timeBeginPeriod not found)");
            return;
        }

        if (fnBegin(Caps::kTimerPeriodMs) == 0u) {
            g_active = true;
            Core::LogFmt("timer: high-resolution %ums Windows timer OK (winmm!timeBeginPeriod)", Caps::kTimerPeriodMs);
        } else {
            Core::LogLine("timer: timeBeginPeriod failed");
        }
    }

    void Shutdown() noexcept {
        if (g_active && g_fnEnd) {
            g_fnEnd(Caps::kTimerPeriodMs);
            g_active = false;
        }
    }

} // namespace OptFix::Timer
