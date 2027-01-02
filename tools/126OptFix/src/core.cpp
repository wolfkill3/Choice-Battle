#include "core.h"
#include <cstdio>
#include <cstdarg>
#include <cstring>

/* =========================================================================
 * Zero-UCRT / msvcrt.dll shims (keeps 126OptFix.mix compatible with Win7 SP0)
 * ========================================================================= */
extern "C" {

extern int __cdecl _vsnprintf(char *buf, size_t cnt, const char *fmt, va_list ap);

int __cdecl opt_ms_vsnprintf(char *buf, size_t cnt, const char *fmt, va_list ap) __asm__("___ms_vsnprintf");
int __cdecl opt_ms_vsnprintf(char *buf, size_t cnt, const char *fmt, va_list ap) {
    if (!buf || cnt == 0) return 0;
    int r = _vsnprintf(buf, cnt, fmt, ap);
    buf[cnt - 1] = '\0';
    return r;
}

int __cdecl opt_vsnprintf(char *buf, size_t cnt, const char *fmt, va_list ap) __asm__("_vsnprintf");
int __cdecl opt_vsnprintf(char *buf, size_t cnt, const char *fmt, va_list ap) {
    if (!buf || cnt == 0) return 0;
    int r = _vsnprintf(buf, cnt, fmt, ap);
    buf[cnt - 1] = '\0';
    return r;
}

int __cdecl __ms_snprintf(char *buf, size_t cnt, const char *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    int r = opt_ms_vsnprintf(buf, cnt, fmt, ap);
    va_end(ap);
    return r;
}

/* Stack probe helper needed by libjpeg.a (jquant2-12.c.obj) under -nostdlib */
void __attribute__((naked, used)) __chkstk_ms(void) {
    __asm__ __volatile__(
        "pushl %%ecx\n\t"
        "pushl %%eax\n\t"
        "cmpl  $0x1000, %%eax\n\t"
        "lea   12(%%esp), %%ecx\n\t"
        "jb    2f\n\t"
        "1:\n\t"
        "subl  $0x1000, %%ecx\n\t"
        "orl   $0, (%%ecx)\n\t"
        "subl  $0x1000, %%eax\n\t"
        "cmpl  $0x1000, %%eax\n\t"
        "ja    1b\n\t"
        "2:\n\t"
        "subl  %%eax, %%ecx\n\t"
        "orl   $0, (%%ecx)\n\t"
        "popl  %%eax\n\t"
        "popl  %%ecx\n\t"
        "ret\n\t"
        ::: "memory"
    );
}

} // extern "C"

namespace OptFix::Core {

    namespace {
        char   g_pluginDir[MAX_PATH]{};
        char   g_logPath[MAX_PATH]{};
        bool   g_logEnabled        = true;
        DWORD  g_mainThreadId      = 0;
        DWORD  g_startTick         = 0;
        void **g_sharedSortScratch = nullptr;

        [[nodiscard]] bool ReadIniBool(const char *iniPath, const char *key, bool defVal) noexcept {
            return ::GetPrivateProfileIntA("modules", key, defVal ? 1 : 0, iniPath) != 0;
        }
    } // namespace

    const char *GetPluginDir() noexcept    { return g_pluginDir; }
    DWORD       GetMainThreadId() noexcept { return g_mainThreadId; }
    DWORD       GetStartTick() noexcept    { return g_startTick; }

    void InitPathsAndConfig(HMODULE hInst, Config &cfg) noexcept {
        g_mainThreadId = ::GetCurrentThreadId();
        g_startTick    = ::GetTickCount();
        cfg            = Config{};

        char dir[MAX_PATH]{};
        const DWORD len = ::GetModuleFileNameA(hInst, dir, MAX_PATH);
        if (len == 0 || len >= MAX_PATH - 48) return;
        char *slash = std::strrchr(dir, '\\');
        if (!slash) return;
        slash[1] = '\0';
        std::strcpy(g_pluginDir, dir);

        char iniPath[MAX_PATH]{};
        if (std::strlen(dir) + 14 < MAX_PATH) {
            std::strcpy(iniPath, dir);
            std::strcat(iniPath, "126OptFix.ini");
            const DWORD attr = ::GetFileAttributesA(iniPath);
            if (attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY)) {
                cfg.log         = ReadIniBool(iniPath, "log",         true);
                cfg.rings       = ReadIniBool(iniPath, "rings",       true);
                cfg.drawlists   = ReadIniBool(iniPath, "drawlists",   true);
                cfg.osort       = ReadIniBool(iniPath, "osort",       true);
                cfg.psort       = ReadIniBool(iniPath, "psort",       true);
                cfg.fx_cull     = ReadIniBool(iniPath, "fx_cull",     true);
                cfg.fx_batch    = ReadIniBool(iniPath, "fx_batch",    true);
                cfg.jpeg        = ReadIniBool(iniPath, "jpeg",        true);
                cfg.audio       = ReadIniBool(iniPath, "audio",       true);
                cfg.audio_ch    = ReadIniBool(iniPath, "audio_ch",    true);
                cfg.cpu_opt     = ReadIniBool(iniPath, "cpu_opt",     true);
                cfg.crashlog    = ReadIniBool(iniPath, "crashlog",    true);
                cfg.timer       = ReadIniBool(iniPath, "timer",       true);
                cfg.noghost     = ReadIniBool(iniPath, "noghost",     true);
                cfg.cursor_lock = ReadIniBool(iniPath, "cursor_lock", false);
            }
        }

        g_logEnabled = cfg.log;
        if (g_logEnabled && std::strlen(dir) + 14 < MAX_PATH) {
            std::strcpy(g_logPath, dir);
            std::strcat(g_logPath, "126OptFix.log");
            ::DeleteFileA(g_logPath);
        }
    }

    void LogLine(const char *msg) noexcept {
        if (!g_logEnabled || !g_logPath[0] || !msg) return;
        HANDLE h = ::CreateFileA(g_logPath, FILE_APPEND_DATA,
                                 FILE_SHARE_READ | FILE_SHARE_WRITE,
                                 nullptr, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
        if (h != INVALID_HANDLE_VALUE) {
            DWORD written = 0;
            ::WriteFile(h, msg, static_cast<DWORD>(std::strlen(msg)), &written, nullptr);
            ::WriteFile(h, "\r\n", 2, &written, nullptr);
            ::CloseHandle(h);
        }
    }

    void LogFmt(const char *fmt, ...) noexcept {
        if (!g_logEnabled || !g_logPath[0] || !fmt) return;
        char buf[512];
        va_list ap;
        va_start(ap, fmt);
        std::vsnprintf(buf, sizeof(buf), fmt, ap);
        va_end(ap);
        buf[sizeof(buf) - 1] = '\0';
        LogLine(buf);
    }

    bool VerifyGame126Pe(const uint8_t *game) noexcept {
        const auto *dos = reinterpret_cast<const IMAGE_DOS_HEADER *>(game);
        if (dos->e_magic != IMAGE_DOS_SIGNATURE) return false;
        if (dos->e_lfanew < 0x40 || dos->e_lfanew > 0x1000) return false;

        const auto *nt = reinterpret_cast<const IMAGE_NT_HEADERS32 *>(game + dos->e_lfanew);
        if (nt->Signature != IMAGE_NT_SIGNATURE) return false;
        if (nt->FileHeader.Machine != IMAGE_FILE_MACHINE_I386) return false;
        if (nt->OptionalHeader.Magic != IMAGE_NT_OPTIONAL_HDR32_MAGIC) return false;

        if (nt->FileHeader.TimeDateStamp != kGamePeTimestamp ||
            nt->OptionalHeader.SizeOfImage != kGamePeSizeImage) {
            LogFmt("PE gate: skipped (Game.dll ts=0x%08lX size=0x%08lX, expected 0x%08X/0x%08X)",
                   static_cast<unsigned long>(nt->FileHeader.TimeDateStamp),
                   static_cast<unsigned long>(nt->OptionalHeader.SizeOfImage),
                   kGamePeTimestamp, kGamePeSizeImage);
            return false;
        }
        return true;
    }

    bool PatchU32(uint8_t *addr, uint32_t expected, uint32_t value) noexcept {
        if (*reinterpret_cast<uint32_t *>(addr) != expected) return false;
        DWORD oldProt = 0;
        if (!::VirtualProtect(addr, 4, PAGE_EXECUTE_READWRITE, &oldProt)) return false;
        *reinterpret_cast<uint32_t *>(addr) = value;
        ::VirtualProtect(addr, 4, oldProt, &oldProt);
        ::FlushInstructionCache(::GetCurrentProcess(), addr, 4);
        return true;
    }

    bool PatchBytes(uint8_t *addr, const uint8_t *expected, const uint8_t *replacement, size_t len) noexcept {
        if (expected && std::memcmp(addr, expected, len) != 0) return false;
        DWORD oldProt = 0;
        if (!::VirtualProtect(addr, len, PAGE_EXECUTE_READWRITE, &oldProt)) return false;
        std::memcpy(addr, replacement, len);
        ::VirtualProtect(addr, len, oldProt, &oldProt);
        ::FlushInstructionCache(::GetCurrentProcess(), addr, len);
        return true;
    }

    bool PatchIatExact(void **slot, void *expected, void *replacement) noexcept {
        if (!slot || *slot != expected) return false;
        DWORD oldProt = 0;
        if (!::VirtualProtect(slot, sizeof(void *), PAGE_READWRITE, &oldProt)) return false;
        *slot = replacement;
        ::VirtualProtect(slot, sizeof(void *), oldProt, &oldProt);
        return true;
    }

    void **GetSharedSortScratch() noexcept {
        if (!g_sharedSortScratch) {
            g_sharedSortScratch = static_cast<void **>(::VirtualAlloc(
                nullptr, static_cast<size_t>(Caps::kDrawListNew) * sizeof(void *),
                MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE));
        }
        return g_sharedSortScratch;
    }

} // namespace OptFix::Core
