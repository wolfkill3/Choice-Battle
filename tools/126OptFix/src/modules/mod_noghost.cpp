#include "mod_noghost.h"
#include "../core.h"

namespace OptFix::NoGhost {

    namespace {
        using FnDisableGhosting = void (WINAPI *)();
    }

    void Install() noexcept {
        HMODULE user32 = ::GetModuleHandleA("user32.dll");
        if (!user32) user32 = ::LoadLibraryA("user32.dll");
        if (!user32) {
            Core::LogLine("noghost: skipped (user32.dll unavailable)");
            return;
        }

        const auto fn = reinterpret_cast<FnDisableGhosting>(
            ::GetProcAddress(user32, "DisableProcessWindowsGhosting"));
        if (!fn) {
            Core::LogLine("noghost: skipped (DisableProcessWindowsGhosting not found)");
            return;
        }

        fn();
        Core::LogLine("noghost: DisableProcessWindowsGhosting OK (no white 'Not Responding' freeze on map load)");
    }

} // namespace OptFix::NoGhost
