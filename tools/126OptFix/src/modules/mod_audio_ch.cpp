#include "mod_audio_ch.h"
#include "../core.h"

namespace OptFix::AudioCh {

    namespace {
        using FnAilGetPref = int32_t (__stdcall *)(uint32_t pref);
        using FnAilSetPref = int32_t (__stdcall *)(uint32_t pref, int32_t val);
    }

    void Install() noexcept {
        HMODULE mss = ::GetModuleHandleA("Mss32.dll");
        if (!mss) {
            Core::LogLine("audio_ch: skipped (Mss32.dll not loaded)");
            return;
        }

        const auto fnGet = reinterpret_cast<FnAilGetPref>(::GetProcAddress(mss, "_AIL_get_preference@4"));
        const auto fnSet = reinterpret_cast<FnAilSetPref>(::GetProcAddress(mss, "_AIL_set_preference@8"));
        if (!fnGet || !fnSet) {
            Core::LogLine("audio_ch: skipped (AIL_*_preference exports not found)");
            return;
        }

        const int32_t cur = fnGet(Caps::kMssMixerChId);
        if (cur >= 8 && cur < Caps::kMssTargetChannels) {
            fnSet(Caps::kMssMixerChId, Caps::kMssTargetChannels);
            const int32_t after = fnGet(Caps::kMssMixerChId);
            Core::LogFmt("audio_ch: Mss32 DIG_MIXER_CHANNELS %ld -> %ld OK",
                         static_cast<long>(cur), static_cast<long>(after));
        } else {
            Core::LogFmt("audio_ch: kept existing DIG_MIXER_CHANNELS=%ld", static_cast<long>(cur));
        }
    }

} // namespace OptFix::AudioCh
