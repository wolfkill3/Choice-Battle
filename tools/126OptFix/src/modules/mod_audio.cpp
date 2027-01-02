#include "mod_audio.h"
#include "../core.h"
#include <objbase.h>
#include <mmdeviceapi.h>

namespace OptFix::Audio {

    namespace {
        constexpr GUID kIidIUnknown =
            { 0x00000000, 0x0000, 0x0000, { 0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46 } };
        constexpr GUID kClsidMmDeviceEnumerator =
            { 0xBCDE0395, 0xE52F, 0x467C, { 0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E } };
        constexpr GUID kIidMmDeviceEnumerator =
            { 0xA95664D2, 0x9614, 0x4F35, { 0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6 } };
        constexpr GUID kIidMmNotificationClient =
            { 0x7991EEC9, 0x7E89, 0x4D85, { 0x83, 0x90, 0x6C, 0x70, 0x3C, 0xEC, 0x60, 0xC0 } };

        using FnAilOpen      = void   *(__stdcall *)(uint32_t freq, int32_t bits, int32_t chan, uint32_t flags);
        using FnAilClose     = void    (__stdcall *)(void *dig);
        using FnAilRelease   = void    (__stdcall *)(void *dig);
        using FnAilReacquire = int32_t (__stdcall *)(void *dig);

        CRITICAL_SECTION g_lock{};
        void            *g_digDriver      = nullptr;
        FnAilOpen        g_origOpenDig    = nullptr;
        FnAilClose       g_origCloseDig   = nullptr;
        FnAilRelease     g_fnReleaseDig   = nullptr;
        FnAilReacquire   g_fnReacquireDig = nullptr;
        HANDLE           g_audioEvent     = nullptr;

        void *__stdcall HookOpenDigitalDriver(uint32_t freq, int32_t bits, int32_t chan, uint32_t flags) {
            void *dig = g_origOpenDig(freq, bits, chan, flags);
            ::EnterCriticalSection(&g_lock);
            g_digDriver = dig;
            ::LeaveCriticalSection(&g_lock);
            return dig;
        }

        void __stdcall HookCloseDigitalDriver(void *dig) {
            ::EnterCriticalSection(&g_lock);
            if (g_digDriver == dig) g_digDriver = nullptr;
            ::LeaveCriticalSection(&g_lock);
            g_origCloseDig(dig);
        }

        class AudioNotifier final : public IMMNotificationClient {
        public:
            HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void **ppv) override {
                if (!ppv) return E_POINTER;
                if (IsEqualIID(riid, kIidIUnknown) || IsEqualIID(riid, kIidMmNotificationClient)) {
                    *ppv = static_cast<IMMNotificationClient *>(this);
                    ::InterlockedIncrement(&m_refCount);
                    return S_OK;
                }
                *ppv = nullptr;
                return E_NOINTERFACE;
            }
            ULONG STDMETHODCALLTYPE AddRef() override {
                return static_cast<ULONG>(::InterlockedIncrement(&m_refCount));
            }
            ULONG STDMETHODCALLTYPE Release() override {
                return static_cast<ULONG>(::InterlockedDecrement(&m_refCount));
            }
            HRESULT STDMETHODCALLTYPE OnDeviceStateChanged(LPCWSTR, DWORD) override { return S_OK; }
            HRESULT STDMETHODCALLTYPE OnDeviceAdded(LPCWSTR) override { return S_OK; }
            HRESULT STDMETHODCALLTYPE OnDeviceRemoved(LPCWSTR) override { return S_OK; }
            HRESULT STDMETHODCALLTYPE OnPropertyValueChanged(LPCWSTR, const PROPERTYKEY) override { return S_OK; }
            HRESULT STDMETHODCALLTYPE OnDefaultDeviceChanged(EDataFlow flow, ERole role, LPCWSTR) override {
                if (flow == eRender && (role == eConsole || role == eMultimedia)) {
                    if (g_audioEvent) ::SetEvent(g_audioEvent);
                }
                return S_OK;
            }

        private:
            LONG m_refCount = 1;
        };

        AudioNotifier g_notifier{};

        DWORD WINAPI MonitorThread(LPVOID) {
            if (FAILED(::CoInitializeEx(nullptr, COINIT_MULTITHREADED))) return 0;

            IMMDeviceEnumerator *enumerator = nullptr;
            HRESULT hr = ::CoCreateInstance(kClsidMmDeviceEnumerator, nullptr, CLSCTX_ALL,
                                            kIidMmDeviceEnumerator, reinterpret_cast<void **>(&enumerator));
            if (SUCCEEDED(hr) && enumerator) {
                if (SUCCEEDED(enumerator->RegisterEndpointNotificationCallback(&g_notifier))) {
                    while (::WaitForSingleObject(g_audioEvent, INFINITE) == WAIT_OBJECT_0) {
                        ::Sleep(Caps::kAudioDebounceMs);
                        ::ResetEvent(g_audioEvent);

                        bool acquired = false;
                        for (int attempt = 0; attempt < Caps::kAudioRetries; ++attempt) {
                            bool hadDriver = false;
                            ::EnterCriticalSection(&g_lock);
                            if (g_digDriver && g_fnReleaseDig && g_fnReacquireDig) {
                                hadDriver = true;
                                if (attempt == 0) g_fnReleaseDig(g_digDriver);
                                if (g_fnReacquireDig(g_digDriver) != 0) acquired = true;
                            }
                            ::LeaveCriticalSection(&g_lock);

                            if (!hadDriver || acquired) break;
                            ::Sleep(Caps::kAudioRetryDelayMs);
                        }
                    }
                }
                enumerator->Release();
            }

            ::CoUninitialize();
            return 0;
        }
    } // namespace

    void Install(uint8_t *game) noexcept {
        HMODULE mss = ::GetModuleHandleA("Mss32.dll");
        if (!mss) {
            Core::LogLine("audio: skipped (Mss32.dll not loaded)");
            return;
        }

        void *expOpen    = reinterpret_cast<void *>(::GetProcAddress(mss, "_AIL_open_digital_driver@16"));
        void *expClose   = reinterpret_cast<void *>(::GetProcAddress(mss, "_AIL_close_digital_driver@4"));
        g_fnReleaseDig   = reinterpret_cast<FnAilRelease>(::GetProcAddress(mss, "_AIL_digital_handle_release@4"));
        g_fnReacquireDig = reinterpret_cast<FnAilReacquire>(::GetProcAddress(mss, "_AIL_digital_handle_reacquire@4"));
        if (!expOpen || !expClose || !g_fnReleaseDig || !g_fnReacquireDig) {
            Core::LogLine("audio: skipped (Mss32.dll exports not found)");
            return;
        }

        const uint32_t iatOpenVa  = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kIatAilOpen));
        const uint32_t iatCloseVa = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kIatAilClose));
        const uint32_t digGlobVa  = static_cast<uint32_t>(reinterpret_cast<uintptr_t>(game + Rva::kDigDriver));

        const bool okOpen =
            (game[Rva::kAilOpenCall] == 0xFF && game[Rva::kAilOpenCall + 1] == 0x15 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kAilOpenCall + 2) == iatOpenVa &&
             game[Rva::kAilOpenCall + 8] == 0xA3 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kAilOpenCall + 9) == digGlobVa);

        const bool okClose =
            (game[Rva::kAilCloseThunk] == 0xFF && game[Rva::kAilCloseThunk + 1] == 0x25 &&
             *reinterpret_cast<const uint32_t *>(game + Rva::kAilCloseThunk + 2) == iatCloseVa);

        if (!okOpen || !okClose) {
            Core::LogLine("audio: skipped (Game.dll Mss32 call-site signature mismatch)");
            return;
        }

        ::InitializeCriticalSection(&g_lock);

        void *existingDig = *reinterpret_cast<void **>(game + Rva::kDigDriver);
        if (existingDig) {
            ::EnterCriticalSection(&g_lock);
            g_digDriver = existingDig;
            ::LeaveCriticalSection(&g_lock);
        }

        void *curOpen  = *reinterpret_cast<void **>(game + Rva::kIatAilOpen);
        void *curClose = *reinterpret_cast<void **>(game + Rva::kIatAilClose);
        if (!curOpen || !curClose ||
            curOpen == reinterpret_cast<void *>(&HookOpenDigitalDriver) ||
            curClose == reinterpret_cast<void *>(&HookCloseDigitalDriver)) {
            Core::LogLine("audio: skipped (Mss32 IAT slot invalid)");
            return;
        }

        const bool chained = (curOpen != expOpen) || (curClose != expClose);
        g_origOpenDig  = reinterpret_cast<FnAilOpen>(curOpen);
        g_origCloseDig = reinterpret_cast<FnAilClose>(curClose);

        if (!Core::PatchIatExact(reinterpret_cast<void **>(game + Rva::kIatAilOpen),
                                 curOpen, reinterpret_cast<void *>(&HookOpenDigitalDriver))) {
            Core::LogLine("audio: skipped (AIL_open IAT hook failed)");
            return;
        }
        if (!Core::PatchIatExact(reinterpret_cast<void **>(game + Rva::kIatAilClose),
                                 curClose, reinterpret_cast<void *>(&HookCloseDigitalDriver))) {
            Core::PatchIatExact(reinterpret_cast<void **>(game + Rva::kIatAilOpen),
                                reinterpret_cast<void *>(&HookOpenDigitalDriver), curOpen);
            Core::LogLine("audio: skipped (AIL_close IAT hook failed)");
            return;
        }

        g_audioEvent = ::CreateEventA(nullptr, FALSE, FALSE, nullptr);
        if (g_audioEvent) {
            HANDLE th = ::CreateThread(nullptr, 0, &MonitorThread, nullptr, 0, nullptr);
            if (th) {
                ::CloseHandle(th);
                Core::LogFmt("audio: Mss32 auto-recovery OK (%s, existing_dig=%s)",
                             chained ? "IAT chained" : "IAT direct",
                             existingDig ? "yes" : "no");
                return;
            }
        }
        Core::LogLine("audio: failed to start monitor thread");
    }

} // namespace OptFix::Audio
