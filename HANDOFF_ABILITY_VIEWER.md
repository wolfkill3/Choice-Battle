# HANDOFF — AbilityViewer, визуал Хомуры/Орихиме и скилл `ability-viewer` (Дом → Работа)

**Дата:** 2026-12-02  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Коммиты этой сессии:**
- `f718c556` — `wc3-jass plugin: add portable ability-viewer skill and audit scripts`
- `e021f270` — `Orihime: restore original 32x32 VastoAuraRed_Glow3.blp texture`

---

## 1. Что уже в git (появится на работе после `git pull origin 3.2`)

### 1.1. Портативный скилл `ability-viewer` в плагине `.agents/plugins/wc3-jass/`
Добавлен в `.agents/plugins/wc3-jass/skills/ability-viewer/` (версия `plugin.json` обновлена до `1.1.0`):
- `SKILL.md` — карта файлов AbilityViewer и готовые CLI-команды для экономии токенов и контекста.
- `scripts/_resolve.cjs` — автопоиск путей на **любом ПК** (дом и работа) без хардкода:
  - `repoDir` (`CHOICE_MAP_DIR` или корень репозитория с `map/war3map.j`).
  - `viewerDir` (`CHOICE_VIEWER_DIR`, поиск `AbilityViewer/server.cjs` вверх по родительским папкам или `C:/Games/Choice/AbilityViewer`, `C:/Choice/AbilityViewer`).
  - `warcraftDir` (`viewer-settings.json` → `CHOICE_WARCRAFT_DIR` → `config.json` → автоскан `Warcraft III` / `Warcraft 3 Frozen Throne`).
  - `startupMap` (`viewer-settings.json` → `config.json` → свежий `Choice_Battle_*.w3x` в `Maps/Download`).
- `scripts/audit-hero.cjs <префикс|rawcode|unitId|имя> [--lni|--w3x] [--map <path>]` — аудит всех способностей героя (эффекты, модели, отсутствующие текстуры/модели, звуки, длительность, битые трансформы, неподдержанные нативки).
- `scripts/check-blp.cjs <подстрока>` — проверка BLP-текстур по `LNI resource/`, всем пакам WC3 и базовым `.mpq` (сразу помечает битые 8×8 заглушки `[WARN: SOLID 8x8 PLACEHOLDER!]`).
- `scripts/check-viewer.cjs` — быстрая проверка синтаксиса всех `.js`/`.cjs` в AbilityViewer, доступности паков, базовых MPQ, LNI и `.w3x`.

### 1.2. Исправление текстуры Орихиме (`OiG1`)
- **Причина оранжевых квадратов на `OiG1`:** в `[[[[[Minipack_3.8.mix` файл `Orihime\VastoAuraRed_Glow3.blp` (используется в `Orihime\VastoPreparationAura.mdx` на эмиттерах `Fire Pilar` / `Fire Spark`) оказался битой **8×8 сплошной белой заглушкой** (624 байта, байт-в-байт копия корневого `Red_Glow3.blp` из `ChoiceModels_3.8_HighQuality.mix`).
- **Исправление:** оригинальная 32×32 текстура `Textures\Red_Glow3.blp` из `war3.mpq` (1930 байт, тёмные края `[2,0,1]`, яркий центр `[160,87,40]`) добавлена в карту по пути `resource/Orihime/VastoAuraRed_Glow3.blp` (коммит `e021f270`). Проверено пользователем — **Орихиме починилась**.

---

## 2. ВАЖНО: Изменения в `AbilityViewer` (вне git-репозитория!)

Папка `AbilityViewer` (`C:\Games\Choice\AbilityViewer` дома) **не находится в git-репозитории `Choice-Battle`**.  
Если пользователь не перенёс папку `AbilityViewer` с домашнего ПК на рабочий вручную, нужно проверить, есть ли эти правки в рабочем `AbilityViewer`, и при необходимости применить их на рабочем ПК:

1. **Динамическая папка Warcraft III и папка исходников LNI (`server.cjs`, `map-project.cjs`, `index.html`, `packs.js`, `map-browser.js`, `viewer-language.js`)**:
   - Автопоиск `warcraftDir` при старте (если путь из `config.json`/`viewer-settings.json` с другого ПК не существует — ищет `Warcraft III` / `Warcraft 3 Frozen Throne` с `war3.mpq`/`War3x.mpq`).
   - Автоподхват паков из `warcraftDir`: `UjAPI/Patches/*.mix,*.mpq`, `UjAPI/MPQs/*.mix,*.mpq`, `redist/miles/*.mix` (`MusicForChoiceBattle.mix`), `UjAPIFiles/UjAPI.mpq`, плюс базовые `War3Patch.mpq`, `War3x.mpq`, `War3xlocal.mpq`, `war3.mpq`.
   - Поле **«Папка Warcraft III»** и поле **«Папка исходников карты (LNI)»** в UI с кнопками выбора папки, сохранения в `viewer-settings.json` и **«Открыть LNI-проект»** (`loadLniProject` в `map-project.cjs` + `lniMember` в `server.cjs`, читает `map/war3map.j`, `table/*.ini`, `resource/`, `sound/` напрямую без сборки `.w3x`, при этом открытие `.w3x`/`.w3m` полностью сохранено).
   - Автооткрытие выбранной `.w3x` карты после «Обзор…» или смены папки Warcraft III.

2. **Исправление диалогов «Обзор…» / «Выбрать папку…» (`pick-files.ps1`)**:
   - Ранее диалог открывался **позади браузера** из-за скрытого фонового `node.exe` и непоказанного `$owner` (кнопка «Обзор…» зависала серой).
   - Исправлено: `$owner` теперь явно показывается как невидимое 1×1 окно (`Opacity = 0`, `ShowInTaskbar = $true`, `TopMost = $true`, `Show()` + `Activate()` + `BringToFront()`), добавлен `FolderBrowserDialog` для `-Kind warcraft` и `-Kind mapdir`, а также проверка на пустой `$InitialDirectory`.

3. **Визуальные UjAPI-нативки (`jass-preview.js`, `scene.js`)**:
   - `MorphUnitToTypeIdEx` — чинит превращение Хомуры `HmV1` (`Homura.mdx → HomuraWitch.mdx`, раскрывая полную сцену на 16 эффектов / 4.13 с вместо обрезанных 5 эффектов / 2.68 с).
   - `SetSpecialEffectFacing` (265 вызовов в `war3map.j`!) — поворот эффектов по углу.
   - `GetSpecialEffectModel`, `GetSpecialEffectTimeScale`, `SetSpecialEffectAnimationFrozen`, `SetUnitAnimationFrozen`, `SetSpecialEffectPlayerColour`, `GetUnitVertexColour`, `TimerIsPaused`.
   - `SetSoundVolumeBJ` и `SetSoundPlayPosition` (со смещением `currentTime` в `scene.js`).
   - Прозрачность юнитов (`SetUnitVertexColor`) и эффектов (`SetSpecialEffectAlpha*` / `SetSpecialEffectVertexColour`) проверена — уже полностью работает в `generic.js` + `scene.js`.

4. **Хвосты моделей `RibbonEmitter` (`lib/war3-model.js`, `scene.js`)**:
   - Ранее `RibbonsController` записывал вершины хвостов в локальном пространстве модели, из-за чего на летящих снарядах и рывках хвосты схлопывались в точку.
   - Исправлено: `advanceClip` в `scene.js` передаёт мировую матрицу `rendererData.previewWorld` на каждом шаге, `RibbonsController.appendVertices` трансформирует вершины в мировые координаты, `renderLayers` передаёт `previewRibbonView = view`, а `resizeEmitterBuffers` использует `Math.max` вместо `Math.min`.

---

## 3. Результаты аудита Хомуры (`Choice_Battle_3_8_5.w3x`)

- Все 25 сценариев Хомуры (`HHom` с 5 оружиями + `HHDv`): **0 отсутствующих моделей, 0 отсутствующих текстур, 0 отсутствующих звуков (42/42 ОК), 0 ошибок трансформов**.
- Единственным реальным визуальным отличием от игры было отсутствие `MorphUnitToTypeIdEx` на `HmV1` — исправлено.
- Остальные предупреждения в аудите чисто игровые (не визуальные): статы автоатаки (`HmG1`), блокировки способностей (`HdG1`, `HmD1`), радиус обзора даммиков (`HmB0`, `HmN0`), поля замедления (`HdW1`, `HdR1`).

---

## 4. Быстрый старт на рабочем ПК

```powershell
git pull origin 3.2
node .agents/plugins/wc3-jass/skills/ability-viewer/scripts/check-viewer.cjs
```

Если `check-viewer.cjs` покажет, что в рабочем `AbilityViewer` ещё нет правок из раздела 2 (например, нет `loadLniProject` или `SetSpecialEffectFacing`), попроси AI применить изменения из раздела 2 этого файла.
