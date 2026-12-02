# HANDOFF_WORK — Перенос контекста (Работа → Дом)

**Дата:** 2026-12-02  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Предыдущий запушенный коммит:** `09331772`  
**Статус `pjass`:** `pjass +shadow +filter` — **0 ошибок, 0 предупреждений** (`353 269` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `335 284` строк, UTF-8 BOM + CRLF).  
**Сборка:** `Choice_Battle_3_9.w3x` успешно собрана на рабочем ПК (`cb-build.cjs base`).

---

## Быстрый старт на домашнем ПК

1. В папке репозитория выполни:
   ```powershell
   git pull origin 3.2
   ```
2. Собери карту локально после пулла:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base
   ```
3. Проверить окружение можно командой:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-inspect.cjs env
   ```
   *(На домашнем ПК ченжлоги лежат в `C:\Games\Choice\`, на рабочем — в `C:\Choice\`. Путь определяется автоматически через `_env.cjs`.)*

---

## Что было сделано в рабочей сессии (ветка `3.2`)

### 1. Баланс 3.9 — Homura G, Satoru Gojo (`09331772`, уже было в `origin/3.2`)
- **Homura `G`:** сейв союзника хилит **15% HP**, Мадоке — **30% HP**.
- **Satoru Gojo:** подрезаны станы микро-контроля (`W` `2→1.5с`, `Q+W`/`E+W` `1.5→1с`, `E2` точка `2→1с`, `E2` по себе `2→1.5с`, `F` 5 ур. `1.5→0.75с`, `Q/E+F` `2→1с`), исправлен урон `E2` по себе (`6..10 → 5..9×AGI`) и тултип `[GSE1]`.

### 2. Might Guy (`HGai`): озвучки и нерф `F` (текущий коммит)
- **Озвучки (`map/war3map.j`, `SND_Arr2`, индексы `5249..5341`):** зарегистрированы все **47** уникальных путей `"Guy\\*.mp3"` (по 2 копии через `SND_Add`), чтобы `SndByPath` брал предзагруженные звуки из `soundStr` вместо молчаливого первого запуска.
- **Нерф `F` (Нунчаки, `GyF1`):** урон уменьшен на `2×STR` на всех уровнях — в `Guy_F_Proc` `(3.5 + 0.5*lvl)*STR` → `(1.5 + 0.5*lvl)*STR` (`2 / 2.5 / 3 / 3.5 / 4 × STR`). Обновлены тултипы `[GyF1]` в `table/ability.ini` и `table/en/ability.ini`, перегенерирован `LANG_DATA`.

### 3. Бот Nanaya Shiki (`H069`) (текущий коммит)
- В `BOT_AttackTarget` разблокированы мили-автоатаки для `'H069'`.
- В `BOT_PositionRole` / `BOT_RolePosition` выставлено лёгкое позиционирование сбоку (`radius = 430.` вместо `650.`, убрано принудительное `holdposition`).
- В `BOT_NanayaCombo` убран жёстко залоченный `BOT_NanayaStartReady`, добавлен реактивный `BOT_NanayaCanCast` и цепочки по стадиям игры:
  - 1 раунд (без `E`): `QQWQ`;
  - с `E`: `EQQEQW`;
  - с `R` (12+ ур.): чередует `EQQEQRWE` и `EQQE` → пауза ~0.1с → `RRWQE`.
- Исправлен каст `A1BV` (`E3`) через `BOT_QueuePoint`, а `T` (`A1BZ`) теперь может использоваться и как инициация (`dist 850..1400` / mode `1`), и в середине комбо (`nanayaCombo >= 2`).

### 4. Реверсы и Devil Homura `W` (текущий коммит)
- **Реверсы новых героев:** проверены Guy (11 скиллов), Orihime `G`, снаряды базовой Homura и базовые скиллы Iori (уже были покрыты `ReverseIntercept` / `WaveRedirectedSource`). Добавлен `ReverseIntercept(caster, target)` в **`Iori_F_Act`** и **`Iori_G_Act`** для контактных продолжений (`type_F != 4`, `type_G != 4`).
- **Devil Homura `W` (`HdW1`):** намеренно оставлена без реверса (мгновенная способность). Проверена работа проклятия (`HomuraDevilCurseCooldown` корректно увеличивает КД на `+10% × стаки`, до `+5с`), дополнительно подключён хук в **`AbilityCD(u, abili_id, time0)`** — теперь отложенные перезарядки (`time0 > 1.`) под активным `HdCurse` тоже удлиняются на `+RMinBJ(5., time0 * 0.1 * I2R(stacks))`.

### 5. Кольца дальности `CBS_RangeTick` (текущий коммит)
- Добавлен **Super Buu `Q` (`A0JZ`)** (`reach=3500., area=400., areaAlongHeading=3500.`), чтобы кольцо взрыва было видно за пределами экрана даже на камере 6000.
- Добавлены ещё **38** способностей героев с большой/случайной дальностью (`GyD1`, `A1BS`, `A1CT`, `A1CV`, `A1FM`, `A1G1`, `A1IA`, `A1IF`, `CS01`, `A1HC`, `A1GM`, `SNW1`, `A17G`, `A0PN`, `A12X`, `A12W`, `A1E8`, `HerG`, `A0J2`, `A0XM`, `A0U4`, `A0U1`, `A0GS`, `A0RX`, `A10W`, `A1DW`, `A1DZ`, `A1EM`, `Ao7A`, `IcR1`, `RenR`, `MiQ1`, `MiT1`, `SuQ1/W1/E1`, `A0SX`, `A008`, `AST1`, `A17U`).
- Убран общий фиолетовый маркер конца для таргетов без AoE.

### 6. Ускорение загрузки карты (пункты 1–3, текущий коммит)
*(Минификация/вырезание комментариев в `cb-build.cjs` НЕ делались — по прямому указанию пользователя выполнены только пункты 1–3.)*
- **Звуки (`SND_ArrInit` → `SND_ArrStep`):** `SND_Arr0` остался синхронным (его индексы `278..309` нужны в `Trig_Init2_Actions`), а `SND_Arr1..9` + `SND_HitVoices` (~4 900 `CreateSound`) вынесены с экрана загрузки на синхронный таймер `1.30s` по 1 чанку за тик (растянуто на 13 сек., `SndN` защищён от `null`).
- **Локализация (`tools/lang/core.j`, `tools/lang/gen.js`, `map/war3map.j`):** `LANG_Init` по-прежнему синхронно читает `GetLocale()` и `settings.pld` (`LANG_Saved`), так что у игроков с `settings.pld` = RU даже на EN-варкрафте сразу активен русский язык. Тяжёлые `LANG_Data0..60` (15 081 запись), `LANG_CacheStep` и `LANG_Step` вынесены с экрана загрузки на общий синхронный таймер `LANG_LoadTick` (`0.02s`, по 3 порции за тик — безопасно для мультиплеера, без десинков). `Sh_LangRefresh` после загрузки пересобирает `ShAllLow` для двуязычного поиска в магазине.
- **Тяжёлые таблицы при старте:** убран дубль вызова `SG_DataInit()` (добавлен флаг `SG_DataReady`), `BOT_Data()` вынесен в `BOT_DataDeferred` на `0.15s` (с `BOT_EnsureData()` на входе в `BOT_RunCommand`/`BOT_Tick`), `Sh_InitBuild` сдвинут с `0.0` на `0.25s`. (`Guy_Preload` уже был ленивым — вызывается только при выборе `'HGai'`.)

---

## Что готово к тесту дома

- Озвучки Гая в игре (`Guy\*.mp3`) и новый урон `GyF1` (`2..4×STR`).
- Поведение бота Nanaya (`H069`) в 1-м, 2-м раунде и с `R` (12+ ур.).
- Реверсы на `Iori F/G`, удлинение отложенных КД под `HdW1`, кольцо `Buu Q` (`A0JZ`) на камере 6000.
- Скорость загрузки карты и корректное определение языка из `settings.pld` (в т.ч. RU на EN-клиенте и переключение `-en` / `-ru`).

---

## Известные заметки и соглашения

- В `.agents/plugins/wc3-jass/skills/choice-battle-bots/scripts/cb-bots.cjs:455` есть старая опечатка (`cmdAudit is not defined`) — не использовать `cb-bots.cjs audit` до её правки.
- Все прежние правила актуальны: правки `war3map.j` через `edit_file`, обязательный `cb-audit.cjs` (`pjass +shadow +filter`), двуязычность RU+EN (`table/en/*.ini` + `node tools/lang/gen.js .`), ченжлоги в git не пушить (синхронизировать через `cb-changelog.cjs sync`).
