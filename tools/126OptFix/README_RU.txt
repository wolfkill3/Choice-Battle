126OptFix.mix v3.1 — единый пакет оптимизации и диагностики для Warcraft III 1.26.0.6401
========================================================================================

Совместимость:
- Warcraft III 1.26.0.6401 (сток, WFE, UjAPI 232–428, UjAPI AntiHack: 0 срабатываний)
- Рендер: Direct3D 8, Vulkan (DXVK / d3d8to9+DXVK), OpenGL (-opengl)
- Windows 7 SP0 – Windows 11 (zero UCRT / без VC++ Redistributable)
  Импорты только из системных DLL: msvcrt.dll, KERNEL32.dll, USER32.dll, ole32.dll
- На патчах 1.27 / 1.28.5 плагин безопасно отключается по PE-проверке Game.dll.
- SHA-256 (126OptFix.mix v3.1):
  E518D2E1763898F8BF6B82E05F0CD54EB258608986F91CBF8D1E9D29DA826199

Установка:
1. Скопируйте 126OptFix.mix в корневую папку Warcraft III (рядом с war3.exe).
2. Удалите старые 126OptFixEx.mix или jnfix.mix, если они были.
3. Опционально создайте 126OptFix.ini рядом с .mix для включения/выключения модулей.
4. После запуска проверьте лог 126OptFix.log в папке игры.

Что внутри (14 модулей, 100% lossless, без десинков):
1. rings — расширение буферов скиннинга и костей:
   - Vertex ring: 0x4000 -> 0x10000 (CGxDeviceD3d / D3D8 / Vulkan)
   - Index ring:  0xC000 -> 0x60000 (с защитой по g_GxDevice)
   - Bone matrices: 30 000 -> 174 762 (flush 15 000 -> 87 381, live resize;
     на UjAPI 405+/428 автоматически уступает встроенному авторосту).
2. drawlists — DrawList1 (opaque) и DrawList2 (translucent): 10 000 -> 262 144.
3. osort — стабильный merge sort для DrawList1 (общий буфер 1 МБ).
4. psort — стабильный merge sort для DrawList2 (общий буфер 1 МБ).
5. fx_cull [NEW v3.1] — пропуск пустых PREM / PRE2 / RIBB до добавления в DrawList2.
   Сжимает очередь прозрачных объектов на 40–60% без изменений картинки.
6. fx_batch [NEW v3.1] — кросс-эмиттерный батчинг CParticleEmitter2 в DrawList2:
   - Вынос SetWorld/SetView=Identity, BlendMode=0, Format=3 один раз на серию PRE2.
   - Слияние смежных PRE2 с одинаковым 24-байтным CGxMat в один PrimLock ->
     DrawIndexedPrimitive (до 16 384 вершин, строго 1-в-1 порядок отрисовки).
7. jpeg — ускорение BLP1 JPEG через 32-битный SIMD libjpeg-turbo 3.2.2 (хук IAT
   ijlRead с проверками границ/переполнения и безопасным fallback).
8. audio — автовосстановление Mss32.dll при смене устройства воспроизведения Windows.
9. audio_ch — увеличение DIG_MIXER_CHANNELS: 64 -> 128.
10. cpu_opt — приоритет ABOVE_NORMAL, отключение Win11 EcoQoS/Power Throttling и
    мягкая привязка главного потока к P-ядрам / первому CCD (Intel hybrid и 2-CCD AMD).
11. crashlog v2 — уникальные логи в Errors\YYYY-MM-DD HH.MM.SS OptFixCrash.txt:
    - Auto-Decoded Crash Summary (Culprit, Called via, Reason, Recent, Action)
    - 2 ГБ VA-фрагментация, Handles/GDI/USER, живое состояние движка (DrawList/Bones)
    - Последние 24 файла Storm.dll #267/#268 (без спама TeamColor/TeamGlow)
    - Умная инспекция регистров, байты EIP, стек PE RVA + IDA 0x6F..., чистые модули
12. timer — высокоточный таймер Windows 1 мс (winmm!timeBeginPeriod).
13. noghost — DisableProcessWindowsGhosting (без белого «Не отвечает» на загрузке).
14. cursor_lock — удержание курсора в окне (выкл. по умолчанию; cursor_lock=1 в .ini).

Почему НЕТ sthigh (>2 ГБ) и LAA:
Намеренно отключено. WC3 1.26 (и 1.28.5) использует знаковые int32_t отрицательные
адреса-сентинелы в TSList, поэтому LAA (>2 ГБ) небезопасен.

Замеры FPS (Stock 1.26 vs 126OptFix v3.1, главный 3D-пасс):
Тест 1 — Эмиттеры и эффекты (10 героев, 200 -> 900 эмиттеров + burst):
- Phase 1 (200 эмиттеров):  Avg 44.8 -> 91.3 FPS (+104%) | 1% Low 16.3 -> 41.0 (+151%)
- Phase 2 (500 эмиттеров):  Avg 24.2 -> 53.3 FPS (+121%) | 1% Low  9.4 -> 24.9 (+165%)
- Phase 3 (900 эмиттеров):  Avg 23.2 -> 40.9 FPS ( +76%) | 1% Low  6.5 -> 17.8 (+175%)
- Overall:                  Avg 28.7 -> 58.5 FPS (+104%) | 1% Low  7.1 -> 20.3 (+188%)

Тест 2 — Модели + кости + эмиттеры (300 -> 480 юнитов + 740 эмиттеров, 41k костей):
- Phase 1 (300 юнитов):     Avg 11.6 -> 34.5 FPS (+198%) | 1% Low  6.5 -> 23.1 (+255%)
- Phase 2 (+380 эмиттеров): Avg  6.3 -> 18.5 FPS (+195%) | 1% Low  5.3 -> 14.6 (+176%)
- Phase 3 (480u + 740e):    Avg  6.1 -> 10.9 FPS ( +79%) | 1% Low  4.3 ->  8.6 (+102%)
  (сток: взрыв полигонов >30k костей; v3.1: все 41 009 костей чисто)
- Overall:                  Avg  7.7 -> 20.1 FPS (+162%) | 1% Low  4.3 ->  9.1 (+111%)

Память: +~9–13 МБ WorkingSet (<1% от 2 ГБ лимита), без утечек.
