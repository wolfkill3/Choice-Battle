#include "mod_jpeg.h"
#include "../core.h"
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <csetjmp>
#include <limits>
#include "jpeglib.h"

extern "C" {
static FILE g_dummy_iob[4];
void *_imp___iob = g_dummy_iob;
}

namespace OptFix::Jpeg {

    namespace {
        enum class IjlResult : int32_t { Ok = 0 };
        enum class IjlIoType : int32_t { ReadWholeImageFromBuffer = 3 };
        enum class IjlColor  : int32_t { Other = 0xFF };

        struct IjlProperties {
            int32_t     useExternal;    /* +0x00 */
            uint8_t    *dibBytes;       /* +0x04 */
            int32_t     dibWidth;       /* +0x08 */
            int32_t     dibHeight;      /* +0x0C */
            int32_t     dibPadBytes;    /* +0x10 */
            int32_t     dibChannels;    /* +0x14 */
            IjlColor    dibColor;       /* +0x18 */
            int32_t     dibSubsampling; /* +0x1C */
            const char *jpgFile;        /* +0x20 */
            uint8_t    *jpgBytes;       /* +0x24 */
            int32_t     jpgSizeBytes;   /* +0x28 */
            int32_t     jpgWidth;       /* +0x2C */
            int32_t     jpgHeight;      /* +0x30 */
            int32_t     jpgChannels;    /* +0x34 */
            IjlColor    jpgColor;       /* +0x38 */
            int32_t     jpgSubsampling; /* +0x3C */

            [[nodiscard]] bool IsValidBlpStream(IjlIoType ioType) const noexcept {
                return ioType == IjlIoType::ReadWholeImageFromBuffer
                    && jpgBytes != nullptr
                    && jpgSizeBytes > 0
                    && dibBytes != nullptr
                    && dibWidth > 0
                    && dibHeight != 0
                    && dibHeight != std::numeric_limits<int32_t>::min()
                    && dibChannels > 0
                    && dibPadBytes >= 0
                    && dibColor == IjlColor::Other
                    && jpgColor == IjlColor::Other;
            }
        };

        using FnIjlRead = IjlResult (__stdcall *)(IjlProperties *jc, IjlIoType ioType);
        FnIjlRead g_origIjlRead = nullptr;

        struct ErrorContext {
            jpeg_error_mgr pub;
            std::jmp_buf   jumpBuf;
        };

        void OnErrorExit(j_common_ptr cinfo) {
            auto *err = reinterpret_cast<ErrorContext *>(cinfo->err);
            std::longjmp(err->jumpBuf, 1);
        }

        void OnOutputMessage(j_common_ptr) noexcept {}

        [[nodiscard]] bool DecodeBlpToBuffer(jpeg_decompress_struct &cinfo, const IjlProperties &jc) noexcept {
            const int32_t absH     = std::abs(jc.dibHeight);
            const bool    bottomUp = (jc.dibHeight < 0);

            const uint64_t stride64 = static_cast<uint64_t>(jc.dibWidth) * static_cast<uint64_t>(jc.dibChannels)
                                    + static_cast<uint64_t>(jc.dibPadBytes);
            const uint64_t total64  = stride64 * static_cast<uint64_t>(absH);
            if (stride64 == 0u || total64 > static_cast<uint64_t>(std::numeric_limits<size_t>::max())) {
                return false;
            }
            const size_t stride = static_cast<size_t>(stride64);

            jpeg_mem_src(&cinfo, jc.jpgBytes, static_cast<unsigned long>(jc.jpgSizeBytes));

            if (jpeg_read_header(&cinfo, TRUE) != JPEG_HEADER_OK) return false;

            if (cinfo.data_precision != 8 ||
                static_cast<int32_t>(cinfo.image_width) != jc.dibWidth ||
                static_cast<int32_t>(cinfo.image_height) != absH ||
                cinfo.num_components != jc.dibChannels) {
                return false;
            }

            /* BLP1 JPEG stores raw BGRA channels directly without YCbCr/CMYK conversion */
            cinfo.out_color_space = cinfo.jpeg_color_space;
            cinfo.dct_method      = JDCT_ISLOW;

            if (!jpeg_start_decompress(&cinfo)) return false;

            if (cinfo.output_components != jc.dibChannels ||
                static_cast<int32_t>(cinfo.output_width) != jc.dibWidth ||
                static_cast<int32_t>(cinfo.output_height) != absH) {
                return false;
            }

            while (static_cast<int32_t>(cinfo.output_scanline) < absH) {
                JSAMPROW rows[16];
                const int32_t cur   = static_cast<int32_t>(cinfo.output_scanline);
                const int32_t rem   = absH - cur;
                const int32_t batch = (rem > 16) ? 16 : rem;
                for (int32_t i = 0; i < batch; ++i) {
                    const int32_t row = bottomUp ? (absH - 1 - (cur + i)) : (cur + i);
                    rows[i] = jc.dibBytes + static_cast<size_t>(row) * stride;
                }
                const JDIMENSION readCount = jpeg_read_scanlines(&cinfo, rows, static_cast<JDIMENSION>(batch));
                if (readCount == 0u) return false;
            }

            jpeg_finish_decompress(&cinfo);
            return true;
        }

        IjlResult __stdcall HookIjlRead(IjlProperties *jc, IjlIoType ioType) {
            if (!jc || !jc->IsValidBlpStream(ioType)) {
                return g_origIjlRead(jc, ioType);
            }

            jpeg_decompress_struct cinfo{};
            ErrorContext           jerr{};

            cinfo.err                = jpeg_std_error(&jerr.pub);
            jerr.pub.error_exit      = &OnErrorExit;
            jerr.pub.output_message  = &OnOutputMessage;

            if (setjmp(jerr.jumpBuf) != 0) {
                if (cinfo.mem != nullptr) jpeg_destroy_decompress(&cinfo);
                return g_origIjlRead(jc, ioType);
            }

            jpeg_create_decompress(&cinfo);
            const bool ok = DecodeBlpToBuffer(cinfo, *jc);
            jpeg_destroy_decompress(&cinfo);

            return ok ? IjlResult::Ok : g_origIjlRead(jc, ioType);
        }

        const char *BindMsvcrtIob() noexcept {
            HMODULE msvcrt = ::GetModuleHandleA("msvcrt.dll");
            if (msvcrt) {
                void *realIob = reinterpret_cast<void *>(::GetProcAddress(msvcrt, "_iob"));
                if (realIob) {
                    _imp___iob = realIob;
                    return "msvcrt!_iob";
                }
            }
            _imp___iob = g_dummy_iob;
            return "dummy_iob";
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        const char *iobMode = BindMsvcrtIob();

        const uint32_t iatVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kIatIjlRead));
        if (game[Rva::kIjlReadThunk] != 0xFF || game[Rva::kIjlReadThunk + 1] != 0x25 ||
            *reinterpret_cast<const uint32_t *>(game + Rva::kIjlReadThunk + 2) != iatVa) {
            Core::LogLine("jpeg: skipped (ijlRead thunk mismatch)");
            return;
        }

        HMODULE ijl = ::GetModuleHandleA("ijl15.dll");
        if (!ijl) {
            Core::LogLine("jpeg: skipped (ijl15.dll not loaded)");
            return;
        }

        g_origIjlRead = reinterpret_cast<FnIjlRead>(::GetProcAddress(ijl, MAKEINTRESOURCEA(4)));
        if (!g_origIjlRead) {
            g_origIjlRead = reinterpret_cast<FnIjlRead>(::GetProcAddress(ijl, "ijlRead"));
        }
        if (!g_origIjlRead) {
            Core::LogLine("jpeg: skipped (ijl15.dll!#4 export not found)");
            return;
        }

        if (Core::PatchIatExact(reinterpret_cast<void **>(game + Rva::kIatIjlRead),
                                reinterpret_cast<void *>(g_origIjlRead),
                                reinterpret_cast<void *>(&HookIjlRead))) {
            Core::LogFmt("jpeg: ijlRead IAT hooked -> libjpeg-turbo 3.2.2 SIMD (%s, fallback ready)", iobMode);
        } else {
            Core::LogLine("jpeg: skipped (ijlRead IAT already hooked by another plugin)");
        }
    }

} // namespace OptFix::Jpeg
