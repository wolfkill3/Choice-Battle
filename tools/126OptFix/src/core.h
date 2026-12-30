#pragma once
#ifndef OPTFIX126_CORE_H
#define OPTFIX126_CORE_H

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <cstdint>
#include <cstddef>
#include "config.h"

namespace OptFix::Core {

    void        InitPathsAndConfig(HMODULE hInst, Config &cfg) noexcept;
    const char *GetPluginDir() noexcept;
    DWORD       GetMainThreadId() noexcept;
    DWORD       GetStartTick() noexcept;

    void LogLine(const char *msg) noexcept;
    void LogFmt(const char *fmt, ...) noexcept;

    [[nodiscard]] bool   VerifyGame126Pe(const uint8_t *game) noexcept;
    [[nodiscard]] bool   PatchU32(uint8_t *addr, uint32_t expected, uint32_t value) noexcept;
    [[nodiscard]] bool   PatchBytes(uint8_t *addr, const uint8_t *expected, const uint8_t *replacement, size_t len) noexcept;
    [[nodiscard]] bool   PatchIatExact(void **slot, void *expected, void *replacement) noexcept;
    [[nodiscard]] void **GetSharedSortScratch() noexcept;

} // namespace OptFix::Core

#endif /* OPTFIX126_CORE_H */
