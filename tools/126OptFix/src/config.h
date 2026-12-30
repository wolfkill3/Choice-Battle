#pragma once
#ifndef OPTFIX126_CONFIG_H
#define OPTFIX126_CONFIG_H

#include <cstdint>

namespace OptFix {

    /* =========================================================================
     * Version & Target Fingerprint (Warcraft III 1.26.0.6401 Game.dll)
     * ========================================================================= */
    inline constexpr const char *kPluginName      = "126OptFix";
    inline constexpr const char *kVersionStr      = "126OptFix v3.1 (WC3 1.26.0.6401 | C++20 | Win7-11 | UjAPI 232..428)";
    inline constexpr uint32_t    kGamePeTimestamp = 0x4D83BB00u;
    inline constexpr uint32_t    kGamePeSizeImage = 0x00BB5000u;

    /* =========================================================================
     * Tunable Capacities
     * ========================================================================= */
    namespace Caps {
        /* rings */
        inline constexpr uint32_t kVbOld          = 0x4000u;    /* 16,384 */
        inline constexpr uint32_t kVbNew          = 0x10000u;   /* 65,536 */
        inline constexpr uint32_t kIbOld          = 0xC000u;    /* 49,152 */
        inline constexpr uint32_t kIbNew          = 0x60000u;   /* 393,216 */
        inline constexpr uint32_t kBoneOld        = 30000u;     /* 0x7530 */
        inline constexpr uint32_t kBoneNew        = 0x2AAAAu;   /* 174,762 */
        inline constexpr uint32_t kBoneFlushOld   = 15000u;     /* 0x3A98 */
        inline constexpr uint32_t kBoneFlushNew   = 0x15555u;   /* 87,381 */

        /* drawlists + osort + psort */
        inline constexpr uint32_t kDrawListOld    = 0x2710u;    /* 10,000 */
        inline constexpr uint32_t kDrawListNew    = 0x40000u;   /* 262,144 pointers = 1 MB */

        /* fx_batch */
        inline constexpr uint32_t kFxBatchMaxVtx  = 16384u;     /* 4,096 quads per DIP */

        /* audio recovery */
        inline constexpr uint32_t kAudioDebounceMs   = 250u;
        inline constexpr int      kAudioRetries      = 5;
        inline constexpr uint32_t kAudioRetryDelayMs = 300u;

        /* timer & Mss32 channels */
        inline constexpr uint32_t kTimerPeriodMs     = 1u;
        inline constexpr uint32_t kMssMixerChId      = 1u;      /* DIG_MIXER_CHANNELS */
        inline constexpr int32_t  kMssTargetChannels = 128;
    } // namespace Caps

    /* =========================================================================
     * Verified Game.dll 1.26.0.6401 RVAs
     * ========================================================================= */
    namespace Rva {
        /* g_GxDevice */
        inline constexpr uint32_t kGxDevStoreCode = 0x526D45u;
        inline constexpr uint32_t kGxDevGlobal    = 0xACBD40u;
        inline constexpr uint32_t kGxDevVbIbOff   = 0x664u;     /* uint32_t[7] at dev+0x664..0x67C */

        /* Vertex / Index / Bone rings */
        inline constexpr uint32_t kVbCmpOp        = 0x530811u;
        inline constexpr uint32_t kVbPush1Op      = 0x530B40u;
        inline constexpr uint32_t kVbPush2Op      = 0x531351u;
        inline constexpr uint32_t kIbCmpOp        = 0x5308F5u;
        inline constexpr uint32_t kIbPush1Op      = 0x530B33u;
        inline constexpr uint32_t kIbPush2Op      = 0x531344u;
        inline constexpr uint32_t kBoneInitFn     = 0x50B760u;
        inline constexpr uint32_t kBoneAllocFn    = 0x508730u;  /* Detoured by UjAPI 405+/428 */
        inline constexpr uint32_t kBoneLimitCmp   = 0x508782u;
        inline constexpr uint32_t kBoneFlushCmp   = 0x50875Eu;
        inline constexpr uint32_t kBoneInitFlag   = 0xAB8334u;
        inline constexpr uint32_t kBoneCount      = 0xAB833Cu;

        /* DrawList1 (opaque) & DrawList2 (translucent) */
        inline constexpr uint32_t kDl1Count       = 0xACBBE0u;
        inline constexpr uint32_t kDl2Count       = 0xACBBF0u;
        inline constexpr uint32_t kDl1Array       = 0xAC1F88u;
        inline constexpr uint32_t kDl1CmpOp       = 0x50B1B4u;
        inline constexpr uint32_t kDl1MovOp       = 0x50B1C8u;
        inline constexpr uint32_t kDl1Ref1Op      = 0x50B1E0u;
        inline constexpr uint32_t kDl1Ref2Op      = 0x50B1FBu;
        inline constexpr uint32_t kDl1Ref3Op      = 0x50B206u;
        inline constexpr uint32_t kDl1Ref4Op      = 0x50B23Bu;

        inline constexpr uint32_t kDl2Array       = 0xAB8348u;
        inline constexpr uint32_t kDl2CmpOp       = 0x50B3A6u;
        inline constexpr uint32_t kDl2MovOp       = 0x50B3BAu;
        inline constexpr uint32_t kDl2Ref1Op      = 0x50B3D0u;
        inline constexpr uint32_t kDl2Ref2Op      = 0x50B3EAu;
        inline constexpr uint32_t kDl2Ref3Op      = 0x50B404u;

        /* osort & psort */
        inline constexpr uint32_t kDl1Comparator  = 0x508670u;
        inline constexpr uint32_t kDl1LessCore    = 0x5083C0u;
        inline constexpr uint32_t kDl1PushCmp     = 0x50B1F3u;
        inline constexpr uint32_t kDl1PushSize    = 0x50B1F8u;
        inline constexpr uint32_t kDl1CallQsort   = 0x50B200u;

        inline constexpr uint32_t kDl2Comparator  = 0x5086D0u;
        inline constexpr uint32_t kDl2PushCmp     = 0x50B3E2u;
        inline constexpr uint32_t kDl2PushSize    = 0x50B3E7u;
        inline constexpr uint32_t kDl2CallQsort   = 0x50B3EFu;
        inline constexpr uint32_t kIatQsort       = 0x86D3C0u;

        /* fx_cull */
        inline constexpr uint32_t kPremLoopHead   = 0x50A920u;
        inline constexpr uint32_t kPremLoopNext   = 0x50A94Eu;
        inline constexpr uint32_t kPre2LoopHead   = 0x50A9A0u;
        inline constexpr uint32_t kPre2LoopNext   = 0x50A9D4u;
        inline constexpr uint32_t kRibbLoopHead   = 0x50AA20u;
        inline constexpr uint32_t kRibbLoopNext   = 0x50AA4Eu;

        /* fx_batch */
        inline constexpr uint32_t kDl2SortedCount = 0xACBBCCu;
        inline constexpr uint32_t kDl2LoopCheck   = 0x50B3FAu;
        inline constexpr uint32_t kDl2Case0Fn     = 0x50B120u;
        inline constexpr uint32_t kDl2Case1Fn     = 0x4F4D70u;
        inline constexpr uint32_t kDl2Case2Fn     = 0x4F4630u;
        inline constexpr uint32_t kDl2Case3Fn     = 0x7E6460u;
        inline constexpr uint32_t kDl2Case4Fn     = 0x508620u;
        inline constexpr uint32_t kDl2PostItemFn  = 0x508300u;
        inline constexpr uint32_t kPre2BuildQuad  = 0x4F44D0u;
        inline constexpr uint32_t kPre2ViewMatBuf = 0xAB81C0u;
        inline constexpr uint32_t kMat43Mul       = 0x4B6B30u;
        inline constexpr uint32_t kGxGetWorld     = 0x526720u;
        inline constexpr uint32_t kGxGetView      = 0x526710u;
        inline constexpr uint32_t kGxSetWorld     = 0x526670u;
        inline constexpr uint32_t kGxSetView      = 0x526650u;
        inline constexpr uint32_t kGxSetBlend     = 0x526190u;
        inline constexpr uint32_t kGxSetFormat    = 0x5261B0u;
        inline constexpr uint32_t kGxSetMaterial  = 0x5260E0u;
        inline constexpr uint32_t kGxPrimLock     = 0x526470u;
        inline constexpr uint32_t kGxPrimUnlock   = 0x5264A0u;

        /* jpeg (ijl15.dll!#4 ijlRead) */
        inline constexpr uint32_t kIjlReadThunk   = 0x78B62Eu;
        inline constexpr uint32_t kIatIjlRead     = 0x86D8DCu;

        /* audio (Mss32.dll digital driver) */
        inline constexpr uint32_t kAilOpenCall    = 0x6CA2EDu;
        inline constexpr uint32_t kAilCloseThunk  = 0x7E2104u;
        inline constexpr uint32_t kDigDriver      = 0xAD162Cu;
        inline constexpr uint32_t kIatAilOpen     = 0x86D928u;
        inline constexpr uint32_t kIatAilClose    = 0x86D9A0u;

        /* Storm.dll IAT hooks for CrashLog v2 */
        inline constexpr uint32_t kIatSFileOpen   = 0x86D554u;  /* #267 */
        inline constexpr uint32_t kIatSFileOpenEx = 0x86D56Cu;  /* #268 */
    } // namespace Rva

    /* =========================================================================
     * Runtime module toggles (optional 126OptFix.ini next to 126OptFix.mix)
     * ========================================================================= */
    struct Config {
        bool log         = true;
        bool rings       = true;
        bool drawlists   = true;
        bool osort       = true;
        bool psort       = true;
        bool fx_cull     = true;
        bool fx_batch    = true;
        bool jpeg        = true;
        bool audio       = true;
        bool audio_ch    = true;
        bool cpu_opt     = true;
        bool crashlog    = true;
        bool timer       = true;
        bool noghost     = true;
        bool cursor_lock = false; /* Opt-in only */
    };

} // namespace OptFix

#endif /* OPTFIX126_CONFIG_H */
