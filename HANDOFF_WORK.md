# HANDOFF_WORK — Перенос контекста (Дом → Работа)

**Дата:** 2026-12-02  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Последний закоммиченный и запушенный коммит (до этого файла):** `41cf970e`  
**Статус `pjass`:** `pjass +shadow +filter common.j Blizzard.j map\war3map.j` — **0 ошибок, 0 предупреждений** (`333 852` строк, UTF-8 BOM + CRLF).

---

## Быстрый старт на рабочем ПК

1. В папке репозитория выполни:
   ```powershell
   git pull origin 3.2
   ```
2. Открой проект в Antigravity — проектный плагин `.agents/plugins/wc3-jass/` подхватится автоматически, включая **новый кросс-машинный скилл `choice-battle-toolkit`**.
3. Скрипты `choice-battle-toolkit` сами определяют пути рабочего ПК из `map/[PinkieWork]AssembleMap.bat`:
   - `C:\pjass.exe`, `C:\common.j`, `C:\Blizzard.j`
   - `C:\Users\Maxim\Downloads\w3x2lni_enUS_v2.7.1\w2l.exe`
   - Выходные папки: `C:\Program Files (x86)\Warcraft 3 Frozen Throne\maps\download\`, `C:\Choice\`
4. Проверить окружение одной командой:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-inspect.cjs env
   ```

---

## Что было сделано в домашней сессии (ветка `3.2`)

### 1. `CBS_Range` и исправление утечки Frieza (`1829b03b`)
- Расширены RU+EN метки в `CBS_RangeReadTip`, добавлено кеширование координат (`CBS_RangeX`/`CBS_RangeY`) в `CBS_RangeDraw`, ранний выход `y > 0.25` в `CBS_RangeHoveredSlot` и кеш слотов `CBS_AbIcon`/`CBS_AbSlot` в `CBS_AbScan`.
- В `CBS_RangeTick` добавлены оверрайды дальности для Homura (`HmD1` = 1200, `HmG1` = 750, `HmS0` = 0) и `Ad07` = 2500, `UKD1` = 2000.
- Исправлен баг в `Push_FriezaCombo2`: утечка глобального хендла и потенциальный бесконечный цикл (`IsTerrainPathable` без обновления `x`/`y`).

### 2. Переработка и полировка Хомуры Акеми (`HHom` / `HHDv`) (`ec9f8055`, `2e81cd8b`, `552c17be`, `8b0da6f7`, `2fa03c64`)
- **Трансформация** переведена на стандартный WC3 Bear Form (`HmM1`/`HmM2` с `_parent = "Abrf"`, `Requires = ""`, `Requiresamount = ""`) в `HomuraChangeForm` (с fallback на `MorphUnitToTypeIdEx`) и интегрирована в `RemoveTransformation` через `HomuraRevertBridge`.
- **Исправлена разблокировка `HmV1` (G2)** в `HomuraUnlockDevil` (`UnitRemoveAbility('HmD1')` перед `UnitAddAbility('HmV1')`, восстановление в `HomuraChangeForm` и `HomuraVowRoundReset`).
- **Визуал и эффекты**:
  - Добавлены слои VFX (`FlashAura.mdx`, `effect_mythic_VoidRiftPurple.mdx`, `DarkPulse.mdx`, `RibbonShadow.mdx`, `Gear.mdx`) — все проверены, 0 отсутствующих текстур.
  - Повороты крыльев/эффектов: `WitchAwakening` повёрнут на `hwFacing + 90.` через `SetSpecialEffectFacing` (в `HomuraWitchFx`), `WitchAegis` — `+90.` через `SetSpecialEffectFacing` (включая `HdShieldFlash`).
- **Баланс и механики**:
  - `T` (*Остановка времени*): база `HmT1` = **5 сек / 70 сек КД**, Devil `HdT1` = **6 сек / 60 сек КД** (код + RU/EN `ability.ini`).
  - `HdE1` (*Крылья спасения*): выдаёт временный класс сопротивления остановке времени `'TSrs'` + `UpdateClassBar` + 20-сек индикатор `CreateModeIndicatorForm`.
  - Добавлены UI-индикаторы длительности остановки времени (`CreateModeIndicatorForm`) для **Homura `T`** (`HmT1`/`HdT1`) и **Hit `G`** (`HtG1`).
- **Тултипы (RU + EN)**:
  - Раскрашены 10 нераскрашенных `INT`-статов у Devil Homura (`HdQ1`/`HdW1`/`HdE1`/`HdR1` RU+EN).
  - Исправлены расхождения в EN (`HdR1` Radius `450→650`, `HdQ1` Radius `300→500`, `HmE1` Range `1600→1200`), добавлен `Cooldown: 90→60 sec.` в `HdT1`.

### 3. Массовые правки тултипов, чистка `Beta 3` и аудит героев (`85a658da`)
- Массово добавлены отсутствующие `Дальность:`/`Range:` и `AoE:` для **160** активных способностей героев в `table/ability.ini` (588 уровней) и **150** в `table/en/ability.ini` (576 уровней), перегенерирован `LANG_DATA`.
- Убран `Beta 3` из базовых файлов карты (`table/w3i.ini`, `map/war3mapskin.txt`, `table/en/war3mapskin.txt`, `map/war3map.j` `LANG_F("UPKEEP_*")`).
- Проведён аудит логики и утечек у **Hit, Haku, Mayuri, Ishida** (212 функций) — критических ошибок и утечек не найдено.
- Исправлено перекрытие нескольких одновременных остановок времени (`TSE_SrcL`/`TSE_SrcEnd`/`TSE_HasSrc`/`TSE_Reschedule`/`TSE_StopSrc`): короткий таймскип (например, `Hit G`) больше не обрывает и не сокращает длинный (`Homura T` / `Hit T`), а общее время возвращается только после окончания всех активных остановок.

### 4. Новый CLI-тулкит в плагине `wc3-jass` (`8433252d`, `91590bf9`, `41cf970e`)
В `.agents/plugins/wc3-jass/skills/choice-battle-toolkit/` добавлен набор низкотокеновых CLI-скриптов, работающих на обоих ПК (дом + работа). **Всегда использовать их вместо ручных grep/Node-скриптов и ручных `.bat` сборок:**

| Скрипт | Назначение |
|---|---|
| `cb-inspect.cjs` | `env \| hero <id\|name> \| ability <id> \| fn <name>` (с кеш-индексом `war3map.j` в temp) |
| `cb-audit.cjs` | `pjass +shadow +filter` + проверка BOM/CRLF + аудит изменённых функций (`--full` или diff) |
| `cb-build.cjs` | Сборка карты: `base \| beta<N> \| all [--lang]` (автоматически временно подставляет `Beta N` и откатывает в `finally`) |
| `cb-tooltips.cjs` | Аудит/поиск проблем в тултипах способностей (Range/AoE, раскраска статов) |
| `cb-mdx.cjs` | Проверка `.mdx` и их `.blp`-текстур на отсутствие |
| `cb-version.cjs` | `show \| set X.Y.Z \| beta N` — управление версией карты |
| `cb-translate.cjs` | `audit \| sync` — проверка RU/EN паритета, кириллицы в EN и числовых расхождений |
| `cb-changelog.cjs` | Генерация/валидация ченжлогов в едином формате (строго A–Z) |
| `cb-balance.cjs` | Быстрый обзор/сравнение балансных цифр способностей |
| `cb-perf.cjs` | Профилирование/поиск тяжёлых паттернов и таймеров в `war3map.j` |
| `cb-hero-audit.cjs` | Комплексный аудит героя (функции, утечки, тултипы, ассеты) |
| `cb-vfx.cjs` | `search \| unused \| hero` — поиск и подбор VFX-моделей (существующих и в паках) |

> Подробные команды и флаги — в `.agents/plugins/wc3-jass/skills/choice-battle-toolkit/SKILL.md`.

### 5. `AbilityViewer` (локально на домашнем ПК)
- Вне этого репозитория (`C:\Games\Choice\AbilityViewer`) были обновлены `scene.js` (WebGL-ленты `drawLightning` и `drawCineFilters`) и `homura-scenes.js` (`WitchAwakening` yaw = `90`, `WitchAegis` yaw = `90`/`270`). На рабочем ПК эти файлы не синхронизируются через `Choice-Battle` git.

---

## Важные соглашения и предпочтения пользователя

1. **Маленькие атомарные шаги**: правки в `map/war3map.j` вносить строго через `edit_file` небольшими блоками, не читать огромные куски файла, не делать гигантские одноразовые патч-скрипты.
2. **Не трогать снятие бафов в трансформациях**: пользователь прямо указал — **не добавлять `UnitRemoveBuffs`** при смене формы героев (в частности `HomuraChangeForm`).
3. **Трансформации героев**: использовать стандартный WC3 Bear Form (`_parent = "Abrf"`, `Requires = ""`, `Requiresamount = ""`, `UnitAddAbility` + `IssueImmediateOrder(u, "bearform")` + `UnitRemoveAbility`) + интеграцию в `RemoveTransformation` (через `ExecuteFunc`-мост, если целевая функция объявлена ниже в `war3map.j`).
4. **Классы остановки времени**:
   - `'TSkr'` — Time Manipulator (полный иммунитет + полный урон в остановке).
   - `'TSrs'` — Time-Stop Resistant (движение/каст на 50% скорости, взаимоисключаем с `'TSkr'`).
5. **Чистая база без `Beta N`**: в коммитах `table/w3i.ini`, `map/war3mapskin.txt`, `table/en/war3mapskin.txt` и `map/war3map.j` (`LANG_F("UPKEEP_*")`) всегда остаются чистой версией (например, `3.8.5`). Для бета-сборок используется `cb-build.cjs beta<N>`.
6. **Единый формат и расположение ченжлогов**:
   - Все исторические и актуальные ченжлоги хранятся в основной папке Choice: `C:\Games\Choice\` (дома) / `C:\Choice\` (на работе) — путь автоматически определяется через `_env.cjs` (`changelogDir`). Для просмотра и синхронизации: `cb-changelog.cjs list` и `cb-changelog.cjs sync`.
   - Структура: `@here` → `<версия>` → общие пункты (включая изменения настроек карты) → `**Heroes**` → `**Items**`.
   - И герои в `**Heroes**`, и предметы в `**Items**` **обязательно идут строго в алфавитном порядке (A–Z)**.
   - **У новых героев версии не указывать внутренние правки/изменения** — описывать только их финальный набор способностей.
   - **Минитехнические моменты опускать** (утечки хендлов, внутренние банки звуков, технические детали UI).
   - Всегда обновлять обе версии (RU и EN). Ченжлоги в git **не пушить**, если пользователь отдельно не попросил.
7. **Обязательная двуязычность RU + EN**: любые изменения видимых игроку текстов зеркалятся в `table/en/*.ini` + `node tools/lang/gen.js .` (или `Lng("ru", "en")` в JASS).
8. **Обязательная проверка `pjass`**: после каждой правки `map/war3map.j` запускать `cb-audit.cjs` (проверяет `pjass +shadow +filter`, BOM, CRLF и изменённые функции).

---

## Незакрытые мелочи (можно взять в работу при желании)

По отчёту `cb-translate.cjs audit` в проекте остались небольшие хвосты перевода (кириллицы в `table/en/*` — **0**):
- **4 способности героев** без EN-секции: `A0F9`, `A0M9`, `A0MD`, `UKD2`.
- **12 способностей** без EN `Ubertip`.
- **5 числовых расхождений** между RU и EN: `A0ML`, `A13N`, `GST2`, `MeiG`, `MeiT`.

*(На домашнем ПК в рабочей директории остались незастейдженные `resource/Orihime/` и `tools/lang/report.md` — в git они не пушились.)*
