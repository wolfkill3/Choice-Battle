# HANDOFF_WORK — Перенос контекста (Дом ↔ Работа)

**Дата:** 2026-12-30  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Версия карты:** `3.10.3`  
**Статус `pjass`:** `cb-audit.cjs` (`pjass +shadow +filter`) — **0 ошибок** (`390 552` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `372 567` строк, UTF-8 BOM + CRLF, `dupGlobals: 0`).  
**Сборка карт:** `base` (`Choice_Battle_3_10_3.w3x`) и `beta1` (`Choice_Battle_3_10_3_Beta1.w3x`) собраны и скопированы в `C:\Choice\` и `WC3\Maps\Download\`.  
**Статус полевых тестов:** базовые тесты `CH_Heal`/`CH_Mana` проведены на домашнем ПК; осталось перепроверить свежие правки ботов и таргетинга по верхней панели.  
**`.mix`-паки (в репо):** не менялись.

---

## Быстрый старт на рабочем ПК

1. Подтянуть свежую ветку `3.2`:
   ```powershell
   git pull origin 3.2
   ```
2. Проверить JASS и собрать тестовую карту:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-audit.cjs
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs beta1
   ```

---

## Что сделано (2026-12-28, ветка `3.2`)

Полностью реализованы **Этап 1** (`4b22e3d3`, `6e38f735`), **Этап 2** (`a0196395`) и **Этап 3** (единая событийная система маны `CH_Mana`) плана [docs/CH_Heal_Plan_3.10.3.md](docs/CH_Heal_Plan_3.10.3.md) — в полном соответствии с архитектурой `CH_Heal` из `Hero_Choice_Heal_Chat` (`H01`/`H02`/`S01`), но без рискованного обнуления нативного регена в `.ini`.

### 1. Этап 1 (работа → дом, `4b22e3d3`, `6e38f735`)
- Багфиксы из аудита: `GetRandomIntMem` (выход из цикла при заполненном диапазоне), `'BfHl'` / `HealAmpHash` (`BF_HealAmpBool` / `BF_HealAmp` в `RecoveryAdjusted`), `CC_UnitEx` (`order = ""`), `GetRandomEnemyUnitFromGroup` (reservoir sampling без утечек), криты (`IsUnitIllusion(c)==false`, порядок `GetRandomInt`, `'A3WR'==0` у Гильгамеша).
- Введён движок `CH_*`: `CH_SyncHP`, `CH_RecalcMinusHeal`, `CH_Heal`, `CH_AntiHealTick` (`0.05с`), `CH_WatchUnit`, `CH_ScanTick` (`0.5с`), `CH_WakeGlobal`.
- Схлопнуты 5 старых `0.01с`-поллеров антихила (`ReduceHeal2`, `GlobalReduceHeal2`, `HY_ReduceHeal_Periodic`, `OS_ReduceHeal_Periodic`, `SodeNoReduceCR2`).
- Переведены на `CH_Heal`: `Bof_Heal`, `Rem_VampHeal`, вампиризм и предметные хилы в `Trig_Text_Damage_Actions`.

### 2. Этап 2 + глубокий аудит (дом → работа)
- **Переведены все оставшиеся 134 точки лечения на `CH_Heal(...)`**:
  - **88 чистых пар** `HealTextTag + SetUnitState/SetWidgetLife` (все периодические/разовые хилы способностей, пассивки, `BuffGrimoireTimerLoop`, `Madoka*`, `HolyChainCast`, `ByakugoCast2`, `ShosenJutsuCast*`, `QRulerCast2`, `RulerRCast4`, оставшиеся хилы в `Trig_Text_Damage_Actions` и др.).
  - **46 особых и составных мест**:
    - воскрешения (`MadokaF3_Periodic`/`F4_Periodic`, `RinneTenseiCast2`, `OrehimeT_IchigoVaster`, `SaberNeroRCast3`, `LucyBlizCast`, `ArcueidFCast2`, `OrihimeTCast`, `OrochimaruF4Cast3`) — после `SetUnitState(..., LIFE, 1)` вызывают `CH_Heal(..., targetHp - 1., CH_HEAL_SPELL)`;
    - сейвы и сбросы HP (`CreateModeIndicatorFormYujiD_Periodic`, `RengokuF_Pass_Act`, `Danzo` в `Trig_Text_Damage_Actions` и `DanzoFAct`, `Touma A16M`, `Anbu I03F`, `MistRing A18L`, `RestronationCast2`, `DrStone_Periodic`) — сохраняют точную семантику (снижение HP вниз через `SetUnitState + CH_SyncHP`, подъём вверх через `CH_Heal`);
    - модифицированные автоатаки (`VergilQ_ModifAttack`, `GilgameshModifiedAttack`, `Karna_ModifAttack`, `Sinon_ModifAttack`) — единый расчёт по `myCustomDamage2` / `CalculatePhysDamage`;
    - остальные: `SaiyanSetCast`, `SteelVoidsCast2`, `BreakerEnergyWaveCast2`, `GungnirCast2`, `HolyChainCast`, `HramCast7`, `GoldenAppleCast3`, `TransformationStartLoop`, `AlbedoE_Periodic`, `YujiT_Morf_Periodic`, `MinatoR_Periodic`, `SabracFAct`, `InitTrig_SinonInt`, `KimimaroHeal_Act`, `MadokaE2_Death`, `SakuyaCast`.
  - Во всей карте остались только 4 намеренных упоминания `myCustomHeal2(` / `HealTextTag(..., "HealthRes")`: внутри `CH_Heal`, UI `TimeAct` (`ResistTxt[17]`), чат `-he` (`Trig_he_Actions`) и расчёт щита в `DM_GTransfer`.
- **Убран критический конфликт 4 старых `0.01с`-поллеров усиления хила**:
  - В `Trig_Multup_Actions` удалён запуск `BuuPassiveRegenCast`, `SunVongolaRegenCast`, `OrihimeFCast`, `MoriaDoppelCast` — их коэффициенты уже применяются в `RecoveryAdjusted` / `CH_Heal` / `CH_AntiHealTick` (раньше возникало двойное усиление и петля обратной связи с `CH_AntiHealTick`).
  - Доппель Мории (`udg_DM[x+1]`, `'H00Q'`) добавлен в `CH_AntiHealTick`, `CH_ScanTick` и `CH_WakeGlobal`; мана-дрейн `MinusManaMoriaCast(Hero[x])` сохранён и защищён условием `UnitIsAlive(Hero[x])`.
  - Добавлен `CH_SyncHP` после бонусов `MaxHP` в `Bof_xa`, `Frieren_T1_Bonus`, `Guy_E_Act` и при раннем выходе `chNet <= 0.` в `CH_Heal`.
- **Попутно исправленные старые баги**:
  - `SteelVoidsCast2` (`A0G0`): теперь реально хилит за каждого врага (по тултипу), а не один раз по старой локалке `l`.
  - `GungnirCast2` и `Trig_Text_Damage_Actions` (`HBGN`): `HealTextTag` теперь вешается на `u`, а не на `c`.
  - `GoldenAppleCast3`: исправлена 2-я ветка (`E` был `null` → `u`) и опечатка в 1-й ветке (`GetWidgetLife(E)` → `GetWidgetMana(E)` при восстановлении маны).
  - `SabracFAct`: `HealthRes` ошибочно множил на `myCustomMana2` вместо `myCustomHeal2`.
  - `VergilQ_ModifAttack`: убран дубль `SetWidgetLife` + выровнен коэффициент `B06N` (`0.4`).
  - `MadokaF3_Periodic`: `UnitRemoveBuffs(caster, false, true)` перенесён до `CH_Heal` (как в `MadokaF4_Periodic`).
  - `MadokaE2_Death`: `IsUnitAlly(E, OwnerOf(E))` → `IsUnitAlly(E, OwnerOf(newCaster))` (хилит союзников, а не всех вокруг).

### 3. Этап 3 — единая событийная система маны `CH_Mana` (дом → работа)
- **Добавлены `CH_SyncMP` и `CH_Mana(chFrom, chTo, chBase, chFlags)`** (`CH_MP_SPELL`, `CH_MP_ITEM`, `CH_MP_NO_TAG`) по той же архитектуре, что `CH_Heal`: расчёт через `RecoveryAdjusted(chTo, chBase, false)`, обрезка по `chGap`, `HealTextTag(..., "ManaRes")` без оверхила, синхронизация `prevMp`/`prevMaxMp` (ключи `3`/`4` в `CH_HT`).
- **Обновлён `RecoveryAdjusted(..., false)`**:
  - использует переданный `refValue` (обратная совместимость с `myCustomMana2(..., 1.)` сохранена);
  - для `'HIc2'` добавлена проверка Васто Лорде `not LoadBoolean(HH, refId, 9595)` (`* 0.60`);
  - перенесён дебафф Доппеля Мории для `Hero[pid]` при живом `udg_DM[pid+1]` (`RMinBJ(1., RMaxBJ(0., 0.20 + 0.01*lvl))`);
  - Сфера Крови (`I043`/`KIL8`) исправлена с `* 1.1` на `* 1.15` (по тултипу) и не складывается с Золотым/Совершенным амулетом (`IGlA`/`KI1I`/`IPlA`/`KI1K`, `* 1.10`);
  - добавлен `'A25F'` (Гон) рядом с `'A26F'` (Эссенция) для полного блока `0%`.
- **Все 11 старых `0.01с`-поллеров маны сведены в `CH_AntiHealTick` (`0.05с`)**:
  - удалены запуски 6 таймеров из `Trig_Multup_Actions` (`BloodSphereMPRegenCast`, `GoldenAmuletMPRegenCast`, `PerfectAmuletMPRegenCast`, `IceBootsRegenCast`, `IceSphereRegenCast`, `MinusManaMoriaCast`), вместо них добавлен `CH_WatchUnit(Hero[x])` при живом Доппеле;
  - `FrozenMinusManaIchigoCast` и `FrozenMinusManaSS3Cast` сведены к `CH_WatchUnit(u)`;
  - `FrozenMinusManaCast3` (`'A26F'`, ключ `5`), `FrozenMinusManaCast` (`'A25F'`, ключ `6`, снимает `'A15F'`) и `FrozenManaCast` (`'A15F'`, ключ `7`, `8с` + `CH_Mana(..., 15%)`) переведены на `CH_HT` + `CH_AntiHealTick` (с паузой в таймстопе и очисткой на смерти / конце раунда / `SH_cold2` / `SH_cold3`);
  - в `FrozenMinusManaCast3` добавлен гард `if not udg_B then return endif` (устраняет 40 лишних таймеров/сек от `Trig_MoveToBase_Actions` на базе);
  - `CH_AntiHealTick` отслеживает `prevMp`/`prevMaxMp` (масштабирует при смене `MaxMana`, пропускает при `HRHash == 1`), применяет `chMpMult` на прирост и `myCustomMana3` на трату маны; `CH_ScanTick` и `CH_WakeGlobal` учитывают `RecoveryAdjusted(..., false) != 1.` и `myCustomMana3(...) != 1.`.
- **Добавлен `CH_SyncMP`** после изменений `MaxMana` и точного рефанда (`Bof_xa`, `HomuraRefundMana`, `HomuraChangeForm` вместе с `CH_SyncHP`, `Frieren_T1_Bonus`, пассивка Фрирен `FrFmana`).
- **Переведены все 52 игровые точки восстановления маны** на `CH_Mana(...)` (все пары `myCustomMana2`, `HomuraFormManaTick`, `FrozenManaCast`, `SakuyaCast` R); `myCustomMana2` сохранён только в UI `TimeAct` (`ResistTxt[19]`) и чате `-he` (`Trig_he_Actions`).
- **Попутно исправлены баги маны**:
  - `MadokaF3_Periodic` / `MadokaF4_Periodic`: `HealTextTag(..., "ManaRes")` считал от `MaxLife` вместо `MaxMana`.
  - `OrochimaruF4Cast3`: `HealTextTag(..., "ManaRes")` считал от `mh` вместо `mm`.
  - `Trig_Text_Damage_Actions` (`IOS2`/`KI0K`): `HealTextTag` вешался на `c` вместо `u`.

### 4. Аудит Этапа 3 и добивка `BNC1`/`BNC2` (дом → работа)
- **Добавлен `CH_FlushMP(chU)` в начале `CH_Mana`**:
  - Устранён критический баг, когда `CH_Mana` → `CH_SyncMP` (например, `SaiyanSetCast` на каждый `SPELL_EFFECT`, `IPlA`/`ISlA`/`A26K`/`GSG1`, Гримуар, Сакуя R) стирал свежую трату маны до тика `CH_AntiHealTick` и отменял скидку расхода MP (`myCustomMana3`: Ледяные сапоги `-25%`, `A15F` `-55%`, Ледяная сфера `-10%`).
  - В `FrozenManaCast` (`A15E`) `CH_Mana` перенесён до `UnitAddAbility(c, 'A15F')`, чтобы `-55%` не применялось ретроактивно к касту до прожатия сапог.
  - Во все 8 воскрешений (9 точек `SetUnitState(..., UNIT_STATE_MANA, 1)`) добавлен `CH_SyncMP` до `CH_Mana`, чтобы `CH_FlushMP` не принял сброс MP до `1` за трату под Ледяными сапогами.
- **Закрыто слепое окно `0.05с` в `CH_WatchUnit`**:
  - Если юнит уже в `CH_Watch` (1-й раунд / Deathmatch), но ключи `3`/`4` были сняты (т.к. `chMpMult == 1` и `chMpCost == 1`), `CH_WatchUnit` теперь сразу инициализирует `prevMp`/`prevMaxMp`.
- **Схлопнуты 2 последних `0.01с`-поллера HP (`BNC1`/`BNC2`)**:
  - `Essence` (`'BNC1'`, Некроз): `0.01с`-поллер `Essence2` полностью убран — блокировку HP ведёт `CH_AntiHealTick` + `CH_Heal`, `Essence` сводится к `SetControlToUnit(..., "necrosis") + CH_WatchUnit(c)`.
  - `FrozenCast` / `FrozenCast2` (`'BNC2'`, Обморожение): убран дублирующий HP-поллинг (`if life2 > life`), добавлен `CH_WatchUnit(c)`, DoT-таймер замедлен с `0.01с` до `0.05с` (5× меньше тиков при точном интервале `0.25с`), инициализированы локалки `t`/`id`.
- **Переведены последние 10 точек восстановления маны и добавлены `CH_Sync*`**:
  - `Trig_Text_Damage_Actions` (`A3WT`, `A4WT`, `SH_MadaraF` — `CH_MP_NO_TAG`), `Trig_ZeroPoint_Revised_Actions2`, `PowerDownBroly` (`A0TL`, `CH_MP_NO_TAG`), `Trig_ManaDrain_Actions2` (`A0QJ`, `CH_MP_NO_TAG`), `ShieldaECast`, `WRinCast2` (`CH_MP_NO_TAG`), `Death_Master_Drain`, `Death_Master_Heal`.
  - `ByakuranFMove`: HP и MP переведены на `CH_Heal`/`CH_Mana` (только при `udg_B and DU2`), исправлен старый баг `RemoveSavedHandle` → `RemoveSavedReal` для `SH_ByakuranGhost` / `SH_ByakuranGhost2`.
  - `YujiD_Target_Periodic`: исправлен старый баг (`hp_persent` → `mp_persent` в мане) и разведён откат вверх (`CH_Heal`/`CH_Mana`) и вниз (`SetUnitState + CH_Sync*`).
  - Добавлены `CH_SyncHP`/`CH_SyncMP` в Изанаги Данзо (`Trig_Text_Damage_Actions`), и `CH_SyncMP` в fallback-ветку `HomuraChangeForm`, `ShikaiAizenCast2`, `LevelSixCast2`.

### 5. Аудит Этапов 1–3 и точечные фиксы (работа → дом, 2026-12-29)
- **Комплект Анбу (`I03F`, `Trig_Text_Damage_Actions`)**: убран дублирующий зелёный `AllTextTag` поверх `CH_Heal` (выводил сырой `nb` без учёта антихила), добавлены `CH_SyncHP(u)` после `SetWidgetLife(u, 1)` и `CH_SyncMP(u)` после списания `25% MaxMP` (чтобы `CH_AntiHealTick` не пересчитывал трату по `myCustomMana3`).
- **Сценарии Мадоки (`MadokaF_Death`, `MadokaF3_Periodic`, `MadokaF4_Periodic`, пассивка в `Trig_Text_Damage_Actions`)**: добавлены `CH_SyncHP` / `CH_SyncMP` во всех точках защитного выставления HP/MP (в F3/F4 оно делалось каждые `0.1с` напрямую — Юкирин `'IHYs'` ур. 3 мог многократно прокать воровство хила о её катсцену; `UnitRemoveBuffs` в конце F3 сохранён).
- **`CH_AntiHealTick`**: проверка `MaxHP` выровнена с MP (`chMax != chPrevMax` вместо одностороннего `>`), чтобы падение `MaxHP` в один тик с регеном не пропускало антихил.
- **`SafeRemoveUnitAbility`**: заменил сырой `UnitRemoveAbility` на `'A26F'`, `'A25F'`, `'A15F'` в `CH_AntiHealTick` и `FrozenMinusManaCast`.
- **`CH_FlushHP`**: добавлен симметрично `CH_FlushMP` и вызывается в начале `CH_Heal`, чтобы родной HP-реген между частыми тиками HoT тоже масштабировался.

### 6. Симуляция 3.10.2 vs 3.10.3, внешнее ревью и финализация (дом → работа, 2026-12-30)
- **Дизассемблирование `game.dll` (1.26) + `UjAPI.dll` + `/learn`**: точная семантика нативов (`float32`, ленивый реген, 3 режима `SetMax`, `R2I`, `MathRealFloor`, `UjAPI` оверрайды) сохранена в `.agents/plugins/wc3-jass/skills/wc3-reverse-engineering/references/native-internals.md` и обновлена в скиллах `wc3-reverse-engineering` и `choice-battle-damage-control`.
- **Автоматическая `float32` симуляция `3.10.2` vs `3.10.3` (`28` сценариев + `60с` бой, коммит `1ef1e8f1`)**:
  - Подтверждено снижение нагрузки за 60с боя: **-96.5% тиков таймеров** (`110 140 → 3 800`) и **-77.6% вызовов `HealTextTag`** (`8 022 → 1 800`).
  - По результатам симуляции исправлены 4 краевых случая:
    1. `CH_FlushHP_Core` + `CH_Heal` + `CH_FlushHP`: добавлена кража `'IHYs'` ур. 3 при сбросе накопленного нативного регена.
    2. `MadokaF3_Periodic` / `MadokaF4_Periodic`: рядом с `UnitRemoveBuffs(..., false, true)` добавлена очистка ауры `'IHYs'`/`'IHYb'`/`'IHYp'` + `HYUKIRIN_CONDITION` + `CH_HT` ключ `2`.
    3. `CH_SyncHP` добавлен после 6 боевых `SetUnitMaxLife` (`Resist_Damage`, `CloudMare`, `I065`/`KIX2`, `Guy_E_Close`, `Sak_HeroTick`).
    4. `CH_AntiHealTick`: обработка дельт HP/MP перенесена ДО тика и снятия истекающих баффов (`A15F` на `t=7.98с` больше не теряет скидку на тике `8.00с`).
- **По результатам внешнего ревью (Codex / сравнение с S05, коммит `1f471fd2` + текущий коммит)**:
  - `NewSaphireCast2`: союзный хил `5% MaxHP` переведён на `CH_Heal(..., CH_HEAL_ITEM)`; снятие `'IHYs'`/`'IOb3'` переведено на `SafeRemoveUnitAbility` со сбросом таймеров и вызовом `CH_RecalcMinusHeal(E)`.
  - `RecoveryAdjusted` + `CH_RecalcMinusHeal`: `MinusHealHash` переведён с `!= 0` / `SaveReal(..., 0.)` на `HaveSavedReal` / `RemoveSavedReal` (поддержка 100% `ReduceHeal`).
  - Добавлены `CH_SetFactor(chKind, chFactor)` / `CH_Amount(chBase, chKind)` (множители по категориям `CH_HEAL_*` / `CH_MP_*`, по умолчанию `1.0x`) и диагностическая чат-команда **`-chstats`** (`CH_ShowStats`, RU+EN, последний хил/мана, текущие коэффициенты и статистика за матч по категориям).
  - **Закрыт проскок высокого нативного регена (`20–100 HP/с`) при частом DoT под антихилом/Некрозом**: в `Trig_Text_Damage_Actions` добавлен `CH_FlushHP(u)` до расчёта урона и сохранение пост-уронного `prevHp` (`GetWidgetLife(u) - nb`) после `SetEventDamage(nb)`.
- **Чейнджлоги `3.10.3`**: подготовлены и упрощены (`changelog/Changelog_3.10.3_RU.txt` и `EN.txt`).

### 7. Боты (Shielder / Ruler) и таргетинг союзников по верхней панели (работа → дом, 2026-12-30)
- **Раскладка слотов у ботов (`BOT_Inventory`, `BOT_Shop`, `Trig_MoveItem_Actions`)**:
  - Предметы из рюкзака (`6..8`) надёжно переносятся в пустые основные слоты (`0..5`) с обходом служебного `0.1с` КД от подбора, fallback через `UnitRemoveItem` + `UnitAddItemToSlot` (с гардом `IsAbilityEnabled(GetUnitAbility(beUnit,'AInv'))`) и вызовом `BOT_Inventory(bi, true)` в ветке `bgGoal == 0`.
  - Поправлена опечатка `ittargId = GetItemTypeId(it)` → `GetItemTypeId(ittarg)` в `Trig_MoveItem_Actions`.
- **Сборка рецептов у ботов (`BOT_BuyGoal`, `BOT_SellOrphanParts`, `BOT_Shop`)**:
  - Исправлена преждевременная покупка руны рецепта (`bgMissingNonRec == 0`), добавлена прямая сборка для рецептов с руной (`IYM0`, `IGP0`, `I06P`, `I06S`, `I06T`, `ITS0` и т.д.) и рецептов без свитка/руны (`elseif bgReady then`, `I040`, `I068`, `I04V`, `IMDi`).
  - Добавлена продажа осиротевших компонентов (и у героя, и в `Chest[playerId]`) при замене цели из-за `BOT_GrailTaken` / `BOT_ConflictingDefense` / `not Sh_ItemAllowed`.
- **Таргетинг союзников и себя по верхней панели героев (`HeroBarTargetLocal`, `CBS_AimTrack`, `CBS_HbSync`, префикс `"CBHT"`)**:
  - Работает у всех игроков (включая выключенные Quickcast/Smartcast/Aim Assist и судью после `-take N`), поддерживает хоткеи и клики мышью по кнопкам способностей и слотам предметов `0..5`.
  - Разрешён строго по своему герою и союзникам по команде (на врагов не работает); для предметов поддержаны `UnitUseItemTarget` и fallback `UnitUseItemPoint`, для способностей — `IssueTargetOrderById` и `IssuePointOrderById`.
- **Ченжлоги `3.10.3`**: дополнены новыми пунктами и синхронизированы в `C:\Choice\`.

---

## Что делать дальше

### 1. Провести полевые тесты `3.10.3` в WC3 (ещё не запускались!)

> **📋 Полный пошаговый тест-план:** [docs/CH_Test_Plan_3.10.3.md](docs/CH_Test_Plan_3.10.3.md) — чат-команды, подготовка, точные ожидаемые числа, критерии провала и чек-лист. Порядок прохождения: **C (P0, мана) → A → B → D → E**.
>
> **Обязательный минимум (P0 + свежие фиксы 2026-12-29):**
> - **C1–C3 (P0):** Ледяные сапоги (`I054` / активка `A15E` в первые `0.05с` 1-го раунда) + Сет Сайяна / Совершенный амулет / Гримуар / Сакуя R; воскрешения с Ледяными сапогами без лишних `+25%` MP.
> - **A1–A3, A5 (P0/P1):** 1-й раунд (`-25%`) и Deathmatch (`-90%`) без двойного среза; вампиризм (`Vergil Q`, `I043`, Экскалибур); усилители (`Буу`, `I00D`, `B074`, `H00Q`) без петли; `CH_FlushHP` при частом HoT и падение `MaxHP` под антихилом.
> - **B1, B3, B4 (P0):** Часы Юкирин (`IHYs` 1–3 стака) без оверхила/рекурсии **и против Мадоки F3/F4** (не должно хилить владельца Юкирина о её катсцену); Некроз (`BNC1`) и Обморожение (`BNC2`, DoT ровно `4/с`, пауза в таймстопе).
> - **D1 (P1):** Комплект Анбу (`I03F`) — **одна** зелёная цифра с учётом антихила (без дубля) и честные `-25% MaxMP` под Ледяными сапогами; остальные сейвы (Данзо, Тоума, Мист-ринг, Юдзи D, Мадока).
> - **E1 (P0):** Мультиплеер (2+ игрока, 3+ раунда) — проверка отсутствия десинков.

Ниже — расширенная сводка по блокам (подробности и команды в [CH_Test_Plan_3.10.3.md](docs/CH_Test_Plan_3.10.3.md)):

#### A. Лечение (`CH_Heal`, Этапы 1–2)
- **1-й раунд (`HealRes = -25%`) и Deathmatch (`HealRes` до `-90%`)**:
  - Активный хил (`Bof_Heal`, `HolyChain`, `ShosenJutsu`, `Madoka W/Q`, `SunRing`, `BuffGrimoire`, `ByakuranF`, `Death_Master`) и вампиризм (`Excalibur`, `I043`, `IGlA`/`IPlA`, `Vergil Q`, `Gilgamesh`, `Karna`, `Sinon`) режутся **ровно 1 раз**; `HealTextTag` совпадает с фактической прибавкой HP, оверхил не спамит.
- **Усилители хила (без петли и двойного усиления)**:
  - Буу (`H02O` > 5 ур.), Солнце Вонголы (`I00D`/`KI58`, `+15%`), Орихиме F (`B074`, `+15%`), Доппель Мории (`H00Q`, `+50%`) — проверить нативный реген и активный хил.
- **Антихил, Юкирин, Некроз и Обморожение**:
  - Часы Юкирин (`IHYs`, 1–3 стака): на 3 стаках владелец получает ровно `50%` от реально заблокированного хила (не оверхила), без рекурсии.
  - Онидзука (`IOb3`), `ReduceHeal`, Соде (`IOb5`): паузятся в таймстопе, снимаются в конце раунда; `CH_Timer` останавливается на базе.
  - **Некроз (`BNC1`, `Essence`) и Обморожение (`BNC2`, `FrozenCast`)**: полностью блокируют и активный хил, и нативный реген (в т.ч. при росте `MaxHP`); DoT Обморожения тикает ровно каждые `0.25с` и паузится в паузе/таймстопе.
- **Сейвы и воскрешения**:
  - Данзо (Изанаги + `DanzoFAct`), Тоума `A16M`, Анбу `I03F`, Мист-ринг `A18L`, Юдзи D (`YujiD_Target_Periodic`, откат HP и MP раздельно!), Мадока F3/F4, Орихиме T, Арквейд F, Люси, Орочимару F4, Dr. Stone — проверить под антихилом, некрозом и с Ледяными сапогами.
- **Криты и Хит (`HHit`)**:
  - Иллюзии не критуют; Гильгамеш не критует под `'A3WR'`.
  - Хит: Q без застревания + модель счётчика меток над головой, F2 с КД `0.6с`, мгновенная E со станом `1.0с` + `0.4с` неуязвимости, урон T в конце таймстопа.

#### B. Мана (`CH_Mana` + `CH_FlushMP`, Этап 3 + аудит)
- **Связка «Ледяные сапоги (`I054` / `A15F`) + мгновенный `CH_Mana`» (главный регрессионный тест!)**:
  - Надеть Ледяные сапоги (`I054`) + Сет Сайяна (`I06E`) или Совершенный амулет (`IPlA`) / Гримуар (`I06X`), кастануть дорогой спелл: должна сработать **и скидка `-25%` (`-55%` под `A15F`)**, и восстановление маны от предмета.
  - Прожать активку Ледяных сапог (`A15E`) **на полном MP** в 1-м раунде и сразу в первые `0.05с` кастануть дорогой спелл — скидка `-55%` должна сработать сразу, без слепого окна.
  - Воскреснуть (Мадока F3/F4, Орочимару F4, Арквейд F, Люси, Орихиме T) **с Ледяными сапогами** — не должно докидывать лишние `+25%` MP от сброса до `1`.
- **Усилители и срезы восстановления MP**:
  - Сфера Крови (`+15%`, не стакается с амулетами), Золотой/Совершенный амулет (`+10%`), SS3 (`-15%`), Ичиго (`-40%` до Васто Лорде, `100%` в Васто Лорде), Доппель Мории (`-(80%-1%*lvl)` только на `Hero[pid]`), Эссенция (`A26F`) и Гон (`A25F`, `0%`, паузятся в таймстопе, снимаются в конце раунда; `A25F` сбивает `A15F`).
  - Перчатки Льда (`A3WT`), Хакка но Тогаме (`A4WT`), Риннеган Мадары (`SH_MadaraF`), Бьякуран F, Цуна Zero Point, Шилдер E, Рин W, Death Master — корректно режутся/усиливаются и не спамят лишними тегами.
- **Смена колец / AlchemySeal (`HRHash`) и смена `MaxMana`**:
  - Хомура (смена формы + рефанд), Фрирен (`T1` + пассивка), `Bof_xa`, Изанаги Данзо, база (`Trig_MoveToBase_Actions` без спама таймеров) — без ложных скачков маны.

### 2. Статус следующих этапов после полевых тестов (согласовано 2026-12-29)
- **Удаление мёртвых невызываемых функций старых `0.01с`-поллеров — пропускаем** (на FPS не влияет, только косметика).
- **Этапы B (перепись контроля) и C (перепись баффов/дебаффов) — НЕ нужны:** в `Choice Battle 3.10.3` `CC_UnitEx` и `BF_UnitEx` уже работают на нативных UjAPI-баффах с заморозкой в `TSE_Buf`; делать только точечные багфиксы при обнаружении конкретных багов.
- **Этап D (урон / криты / FPS) — без переписи:** базовые крит-баги уже закрыты в Этапе 1; если оптимизировать FPS дальше — точечно тяжёлые VFX/дамми-таймеры отдельных скиллов из `cb-perf.cjs` (`CastDragonFist2`, `IchigoBankaiW_CounterPeriodic`, `PowerUpGokuCast2`, `TGilCast6`, `KizaruEPeriodic`).
- **Этап E — финализация и релиз `3.10.3` (нужен после тестов):** закрыть найденные тестами мелочи (если будут), оформить RU+EN ченжлоги `3.10.3` (строго A–Z, `**Hotkey**`, до 3800 символов, без внутренних идентификаторов), собрать финальные `base` + `beta` и выложить ченжлоги в `C:\Choice`.
