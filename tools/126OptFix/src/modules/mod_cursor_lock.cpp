#include "mod_cursor_lock.h"
#include "../core.h"

namespace OptFix::CursorLock {

    namespace {
        DWORD WINAPI MonitorThread(LPVOID) {
            bool locked = false;
            for (;;) {
                HWND fg = ::GetForegroundWindow();
                DWORD pid = 0;
                if (fg) ::GetWindowThreadProcessId(fg, &pid);
                if (fg && pid == ::GetCurrentProcessId() && !::IsIconic(fg)) {
                    RECT r{};
                    if (::GetClientRect(fg, &r) && (r.right - r.left) > 320 && (r.bottom - r.top) > 240) {
                        POINT tl{ r.left, r.top };
                        POINT br{ r.right, r.bottom };
                        ::ClientToScreen(fg, &tl);
                        ::ClientToScreen(fg, &br);
                        RECT clip{ tl.x, tl.y, br.x, br.y };
                        ::ClipCursor(&clip);
                        locked = true;
                    }
                } else if (locked) {
                    ::ClipCursor(nullptr);
                    locked = false;
                }
                ::Sleep(150);
            }
            return 0;
        }
    } // namespace

    void Install() noexcept {
        HANDLE th = ::CreateThread(nullptr, 0, &MonitorThread, nullptr, 0, nullptr);
        if (th) {
            ::CloseHandle(th);
            Core::LogLine("cursor_lock: windowed multi-monitor cursor lock OK");
        } else {
            Core::LogLine("cursor_lock: failed to start monitor thread");
        }
    }

} // namespace OptFix::CursorLock
