#pragma once
#ifndef OPTFIX126_MOD_CRASHLOG_H
#define OPTFIX126_MOD_CRASHLOG_H

#include <cstdint>

namespace OptFix::CrashLog {

    void Install(uint8_t *game) noexcept;

} // namespace OptFix::CrashLog

#endif /* OPTFIX126_MOD_CRASHLOG_H */
