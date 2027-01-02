# HANDOFF — Перенос контекста (Работа → Дом)

**Дата:** 2026-12-01  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Статус `pjass` на момент коммита:** `pjass +shadow +filter common.j Blizzard.j map\war3map.j` — **0 ошибок, 0 предупреждений** (333 660 строк).

---

## Быстрый старт дома

1. В папке репозитория (обычно `C:\Games\Choice\images\Choice-Battle`) выполни:
   ```powershell
   git pull origin 3.2
   ```
2. Открой проект в Antigravity — проектный плагин `.agents/plugins/wc3-jass/` подхватится автоматически (в нём правила JASS/UjAPI, обязательный перевод RU+EN, инкрементальные правки `edit_file`, скиллы `jass-check` и `w3x2lni-workflow`).
3. Открой **новый** чат в Antigravity и напиши:
   > `Прочитай HANDOFF.md и выполни задачу 1 (CBS_Range в map/war3map.j) строго маленькими шагами через edit_file с проверкой pjass.`
4. Инструменты на домашнем ПК (по `map/[Pinkie]AssembleMap.bat`):
   - `C:\Users\Maksim\Downloads\pjass.exe`
   - `C:\Users\Maksim\Downloads\common.j`
   - `C:\Users\Maksim\Downloads\Blizzard.j`
   - `C:\Users\Maksim\Downloads\w3x2lni_enUS_v2.7.2\w2l.exe`

---

## Что УЖЕ сделано и закоммичено в ветке `3.2`

1. **Проектный плагин Antigravity `.agents/plugins/wc3-jass/`**:
   - `rules/AGENTS.md` — правила работы с большими файлами, инкрементальные правки `edit_file`, JASS/UjAPI-гигиена (инициализация `local`, без shadowing, без утечек хендлов, `GetLocalPlayer()` desync safety, UTF-8 BOM + CRLF), обязательная двуязычная синхронизация RU + EN (`table/en/*.ini` + `node tools/lang/gen.js .`), обязательная проверка `pjass`.
   - `skills/jass-check/SKILL.md` и `skills/w3x2lni-workflow/SKILL.md`.
2. **Исправления в `map/war3map.j`**:
   - Исправлены 12 неинициализированных `local` и 8 предупреждений `pjass +shadow`.
   - Синхронизированы чанки `LANG_Data*` после обновления описаний (`node tools/lang/gen.js .`).
3. **Обновления таблиц способностей (`table/ability.ini` + `table/en/ability.ini` + `tools/lang/report.md`)**:
   - Добавлены строки дальности/AoE (RU и EN) для 28 способностей.

---

## Задача 1 (основная в этом репо): Патч индикаторов дальности/AoE (`CBS_Range`) в `map/war3map.j`

**Статус:** НЕ применён (все 7 мест проверены и подготовлены, правок в `CBS_Range*` ещё не вносили).  
**Как применять:** Вносить **по 1–2 функции за ход через `edit_file`** (не одним огромным патч-скриптом), сохраняя **UTF-8 BOM и CRLF**. После применения — проверить `pjass +shadow +filter` и аудит утечек/десинков/неинициализированных переменных.

### 7 блоков правок в `map/war3map.j`

#### 1. `LANG_A` (~L2759–2761) + продублировать в `tools/lang/core.j`
Чтобы `CBS_Range` мог читать локализованные описания способностей, сохранять индекс `LANG_N+1` при `lgF==1`:
```jass
function LANG_A takes integer lgId,integer lgF,integer lgLv,string lgEn returns nothing
if lgF==1 then
call SaveInteger(LANG_HT,lgId,lgLv,LANG_N+1)
endif
call LANG_Reg(0,lgId,lgF,lgLv,lgEn)
endfunction
```
> **Важно:** обязательно продублировать эти же 3 строки в `tools/lang/core.j`, иначе следующий `node tools/lang/gen.js .` перезатрёт `LANG_A` в `war3map.j`.

#### 2. `CBS_RangeNumber` (~L63527–63573)
- Инициализировать все `local`: `valueStart=StringFind(text,"\n"+label,true)`, `stop=0`, `i=0`, `digitsEnd=0`, `itemIndex=0`, `result=0.`, `c=""`.
- Fallback case-insensitive поиска: если `valueStart<0`, попробовать `StringFind(text,"\n"+label,false)`; если снова `<0` — `return 0.`.
- Внутри внешнего `loop` сразу после пропуска пробелов: пропускать префиксы `"до "` (5 байт UTF-8), `"До "` (5 байт UTF-8), `"up to "` (6 байт через `StringCase(SubString(text,valueStart,valueStart+6),false)=="up to "`), затем снова пропустить пробелы.
- Расширить проверку хвоста числа (вместо только `""`, `"\n"`, `"ед."`):
  ```jass
  if (itemIndex==0 or itemIndex+1==levels) and (c=="" or SubString(c,0,1)=="\n" or SubString(c,0,1)=="." or SubString(c,0,1)=="," or SubString(c,0,1)=="(" or SubString(c,0,1)=="-" or SubString(c,0,1)=="+" or SubString(c,0,1)=="/" or StringFind(c,"ед",true)==0 or StringFind(c,"перед",true)==0 or StringFind(c,"cек",true)==0 or StringFind(c,"сек",true)==0 or StringFind(c,"sec",false)==0 or StringFind(c,"pts",false)==0 or StringFind(c,"units",false)==0 or StringFind(c,"to ",false)==0 or StringFind(c,"in front",false)==0 or StringFind(c,"от ",true)==0 or StringFind(c,"from ",false)==0 or StringFind(c,"по ",true)==0 or StringFind(c,"in ",false)==0 or StringFind(c,"→",true)==0) then
  ```

#### 3. `CBS_RangeReadTip` (~L63655–63677)
- `local integer marker=0`
- Убирать `\r` и заменять `|n` регистронезависимо (`false`):
  ```jass
  set description=StringReplace(description,"\r","",true)
  set description="\n"+StringReplace(StringReplace(description,"|n","\n",false),"|r","",false)
  ```
- Расширить списки меток (разбивая длинные строковые литералы через `+`, чтобы каждый литерал был <250 байт):
  - **Cast:** `"Projectile range:;Travel distance:;Dash distance:;Dash range:;Beam length:;Wave length:;Cast range:;Spell range:;Blink range:;Jump range:;Teleport range:;Leap range:;Pull range:;Grab range:;"+"Дальность снаряда:;Дальность полёта:;Дальность полета:;Длина полёта:;Дистанция полёта:;Дальность рывка:;Дальность применения:;Дальность прыжка:;Дальность телепортации:;Длина линии:;Длина волны:;Дистанция:;Рывок:;Max range:;Максимальная дальность:;Дальность:;Range:"`
  - **Area:** `"AoE:;АоЕ:;Area of effect:;Радиус поражения:;Радиус действия:;Область действия:;Область поражения:;Радиус:;Radius:;Область:;Area:"`
  - **Blast:** `"AoE of explosion:;AoE взрыва:;Blast radius:;Explosion radius:;Explosion AoE:;Радиус взрыва:;Область взрыва:;Область(взрыва):"`

#### 4. `CBS_RangeDraw` (~L63707–63741)
- `local real half=0.` и добавить `local real z=0.`
- Заменить `call SetImagePosition(ring,x,y,0.)` на подъём кольца на `+25.` над землёй (чтобы не проваливалось под рельеф/воду):
  ```jass
  set z=GetAxisZEx(x,y,0,true,false)+25.
  call SetImagePosition(ring,x,y,z)
  call SetImageConstantHeight(ring,true,z)
  ```

#### 5. `CBS_RangeTick` (~L63849–64057)
1. **Вверху функции:**
   - Инициализировать все `local`: `slot=-1`, `descriptionId=0`, `rank=0`, `casterArea=0.`, `angle=0.`, `swords=0`, `inSwordZone=false`, добавить `local boolean altHeld=false`.
   - Убрать `IsKeyPressed(CBS_RangeKey)` из выбора `selectedHero` (автопревью работает и при прицеливании без Alt), выставлять `set altHeld=IsKeyPressed(CBS_RangeKey)` внутри блока `if playerIndex>=0 ...`.
   - Ограничить чтение наведённого слота: `if altHeld or not aiming then` → `set slot=CBS_RangeHoveredSlot()` → `endif`.
   - Оба `set CBS_RangeRecentTicks=12` заменить на `set CBS_RangeRecentTicks=5`.
   - Перед `if entry>=0 then` (~L63926) добавить обёртку `if altHeld or aiming then`.
2. **Оверрайды героев** (вставить перед `elseif GetUnitTypeId(selectedHero)=='HSab' then`, ~L63999):
   - `'IoQ1'`: `reach=1000.+100.*I2R(GetUnitAbilityLevel(selectedHero,'IoQ1'))`, `area=250.`, `areaAlongHeading=reach`
   - `'IoW1'`: `reach=1000.`, `area=150.`, `areaAlongHeading=reach`
   - `'IoR1'`: `reach=1000.+1000.*(0.5+0.5*I2R(GetUnitAbilityLevel(selectedHero,'IoR1')))/3.`, `area=200.`, `areaAlongHeading=reach`
   - `'IoF1'` или `'IoG3'`: `reach=1500.`, `area=0.`
   - `'A196'`: `reach=650.`, `area=200.`, `areaAlongHeading=650.`
   - `'A02P'`: `reach=1500.`, `area=250.`, `areaAlongHeading=1500.`
   - `'A0IZ'`: `reach=2000.+5.*I2R(GetHeroAgi(selectedHero,true))`
   - `'A0J5'`: `reach=2000.+10.*I2R(GetHeroAgi(selectedHero,true))`
   - `'A11V'`: `reach=500.+10.*I2R(GetHeroAgi(selectedHero,true))`
   - `'A0XQ'`: `reach=1000.+12.*I2R(GetHeroInt(selectedHero,true))`
   - `'GSQ2'`: `reach=1000.+3.*I2R(GetHeroInt(selectedHero,true))`
   - `'GSE2'`: `reach=1000.+3.*I2R(GetHeroStr(selectedHero,true))`
   - `'A1E5'`: `reach=900.+100.*I2R(GetUnitAbilityLevel(selectedHero,'A1E5'))`, `area=0.`
   - `'MaQ1'`: `reach=1500.`, `area=125.`, `areaAlongHeading=1500.`
   - `'SuF1'`: `reach=1600.`, `area=280.`, `areaAlongHeading=1600.`
3. **Хвост (~L64041–64047)** — запретить оранжевое кольцо на спеллах (только синее/голубое для спеллов, оранжевое — только для дальности атаки при зажатом Alt без прицеливания) и закрыть `if altHeld or aiming then`:
   ```jass
   if reach<=0. and castOrAttack>0. and castOrAttack<=6500. then
   set reach=castOrAttack
   endif
   set castOrAttack=0.
   elseif altHeld and not aiming then
   set castOrAttack=GetUnitAttackRangeByIndex(selectedHero,0)
   endif
   endif
   ```

#### 6. `CBS_KeyTick` (~L64226–64386)
- Инициализировать все `local` + добавить `local integer cbRangePl=0` и `local integer cbRangeEntry=-1` (`set cbF=null` уже есть в конце функции ~L64385).
- Сразу после `call ClickFrameEx(cbF,MOUSE_BUTTON_TYPE_LEFT)` добавить фиксацию последнего нажатого скилла для автопревью:
  ```jass
  if cbS>=6 and cbS<30 then
  set cbRangePl=CBS_Me(PId(GetLocalPlayer()))
  if cbRangePl>=0 and cbRangePl<10 then
  set cbRangeEntry=CBS_RangeEntry(cbRangePl,ModuloInteger(cbS-6,12),0)
  if cbRangeEntry>=0 then
  set CBS_RangeRecent=CBS_Ab[cbRangeEntry]
  set CBS_RangeRecentTicks=5
  endif
  endif
  endif
  ```

#### 7. Инициализация `CBS_RangeRing` (~L66396–66401)
- Поднять начальную высоту на `25.`, включить `SetImageAboveWater` и `SetImageConstantHeight`:
  ```jass
  set CBS_RangeRing[cbK]=CreateImage("UI\\ChoiceRangeRing.tga",256.,256.,0.,0.,0.,25.,128.,128.,0.,2)
  if CBS_RangeRing[cbK]!=null then
  call SetImageAboveWater(CBS_RangeRing[cbK],true,false)
  call SetImageConstantHeight(CBS_RangeRing[cbK],true,25.)
  call SetImageColor(CBS_RangeRing[cbK],255,255,255,0)
  call SetImageRenderAlways(CBS_RangeRing[cbK],false)
  call ShowImage(CBS_RangeRing[cbK],false)
  endif
  ```

### Обязательная проверка после патча
1. `pjass.exe +shadow +filter common.j Blizzard.j map\war3map.j` — 0 ошибок и 0 предупреждений.
2. Проверить изменённые функции на uninitialized locals, shadowing, утечки хендлов и `GetLocalPlayer()` desync safety.
3. Проверить UTF-8 BOM + CRLF в `map/war3map.j` и выполнить краткий аудит парсинга дальности/AoE по героям.

---

## Задача 2 (ВНЕ этого git-репозитория!): AbilityViewer

> **Внимание:** Папка `C:\Choice\AbilityViewer\AbilityViewer` на рабочем ПК **не является git-репозиторием** и **НЕ синхронизируется** через `git push` этого репозитория! Если хочешь продолжить AbilityViewer дома — нужно отдельно скопировать папку `AbilityViewer` (флешка/облако/отдельный git-репо).

**Что уже сделано на рабочем ПК (ортографическую камеру договорились оставить как есть):**
- Настроены `config.json` и `viewer-settings.json` под `Choice_Battle_3_8_5.w3x`.
- **Шаг 1 (`lib/war3-model.js`) — готов:** фикс `str(length)` до первого `\0` (убирает 33 ложные ошибки текстур), `previewTint` + `previewOpacity` для частиц и лент, улучшенные SD-шейдеры (`uTint`, `uUnshaded`, WC3-освещение), `geosetColor` / `KGAC`.
- **Шаг 2 (`app.js`, `legacy-particles.js`, `generic.js`, `scene.js`) — готов:** динамический `tint`, `fade`/`previewOpacity`, сортировка эффектов по глубине (Z).

**Что осталось сделать в AbilityViewer:**
- **Шаг 3 (`jass-preview.js` + `generic.js:383`):** `DestroyEffect` анимация `Death` с fallback для моделей без `Death`, параболическая дуга снарядов (`arc` + pitch), нативки `SetSpecialEffectColour` / `BlzSetSpecialEffect*`, `SetProjectile*`, `Image`, `Ubersplat`, `CineFilter`.
- **Шаг 4 (`generic.js` + `scene.js`):** 3D WebGL молнии (вместо 2D canvas), 3D декали земли (`images` / `ubersplats`), мягкие тени под актёрами, оверлей `cineFilters`.
- **Шаг 5:** `node --check`, аудит на `Choice_Battle_3_8_5.w3x` и проверка живого сервера.
