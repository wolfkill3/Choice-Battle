#pragma once
#ifndef OPTFIX126_MOD_CPU_OPT_H
#define OPTFIX126_MOD_CPU_OPT_H

#include <cstdint>

namespace OptFix::CpuOpt {

    struct Report {
        bool     processPrioritySet = false;
        bool     threadPrioritySet  = false;
        bool     ecoQosDisabled     = false;
        bool     isHybridCpu        = false;
        bool     isMultiCcdCpu      = false;
        uint32_t totalCpuSets       = 0;
        uint32_t pinnedCoreCount    = 0;
    };

    void Install() noexcept;

} // namespace OptFix::CpuOpt

#endif /* OPTFIX126_MOD_CPU_OPT_H */
