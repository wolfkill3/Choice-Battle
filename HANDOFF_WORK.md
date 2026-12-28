# HANDOFF_WORK — Перенос контекста (Дом ↔ Работа)

**Дата:** 2026-12-28  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Версия карты:** `3.10.3`  
**Статус `pjass`:** `cb-audit.cjs` (`pjass +shadow +filter`) — **0 ошибок** (`390 004` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `371 914` строк, UTF-8 BOM + CRLF, `dupGlobals: 0`).  
**`cb-crash-scan.cjs` (diff):** `issuesCount: 0` (52 функции).  
**Сборка карт:** после Этапа 2–3 карта ещё **не пересобиралась** — нужно собрать на рабочем/домашнем ПК и протестировать в игре.  
**`.mix`-паки:** не менялись.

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

---

## Что делать дальше на рабочем ПК

### 1. Собрать `3.10.3` и протестировать в WC3
- **1-й раунд (`HealRes = -25%`) и Deathmatch (`HealRes` до `-90%`)**:
  - Обычный хил способностей (`Bof_Heal`, `HolyChain`, `ShosenJutsu`, `Madoka W/Q`, `SunRing`, `BuffGrimoire`) и вампиризм (`Excalibur`, `I043`, `IGlA`/`IPlA`, `Vergil Q`, `Gilgamesh`, `Karna`, `Sinon`) режутся **ровно 1 раз**, `HealTextTag` совпадает с реальной прибавкой HP, оверхил не спамит.
- **Усилители хила (без петли и двойного усиления)**:
  - Буу (`H02O` > 5 ур., `+1–20%`), Солнце Вонголы (`I00D`/`KI58`, `+15%`), Орихиме F (`B074`, `+15%`), Доппель Мории (`H00Q`, `+50%`) — проверить нативный реген и активный хил; убедиться, что HP не разгоняется экспоненциально.
- **Часы Юкирин (`IHYs`, 1–3 стака) + Онидзука (`IOb3`) + `ReduceHeal` + Соде (`IOb5`) + Некроз (`BNC1`/`BNC2`)**:
  - На 3 стаках Юкирин владелец получает ровно `50%` от реально заблокированного хила (не оверхила), без рекурсии.
  - Дебафы паузятся в таймстопе и снимаются в конце раунда; `CH_Timer` останавливается на базе.
- **Сейвы и воскрешения**:
  - Данзо F (откат HP вверх и вниз), Тоума `A16M`, Анбу `I03F`, Мист-ринг `A18L`, Мадока F3/F4, Орихиме T, Арквейд F, Люси, Орочимару F4, Dr. Stone — проверить под антихилом и под некрозом.
- **Криты**: иллюзии не критуют; Гильгамеш не критует под `'A3WR'`.
- **Хит (`HHit`, из `cec07092`)**: Q без застревания + модель счётчика меток над головой, F2 с КД `0.6с`, мгновенная E со станом `1.0с` + `0.4с` неуязвимости, урон T в конце таймстопа.

### 2. Проверить Этап 3 (мана `CH_Mana` и 11 снятых `0.01с`-поллеров)
- **Усилители/срезы восстановления MP**: Сфера Крови (`+15%`, не стакается с амулетами), Золотой/Совершенный амулет (`+10%`), SS3 (`-15%`), Ичиго (`-40%` до Васто Лорде, `100%` в Васто Лорде), Доппель Мории (`-(80%-1%*lvl)` только на `Hero[pid]`), Эссенция (`A26F`) и Гон (`A25F`, `0%`, паузятся в таймстопе и снимаются в конце раунда).
- **Снижение расхода MP (`myCustomMana3`)**: Ледяная сфера (`-10%`), Ледяные сапоги пассивно (`-25%`) и активно (`A15F`, `-55%` на `8с`, отменяется под `A25F`).
- **Смена колец / AlchemySeal (`HRHash`)** и смена `MaxMana` (Хомура, Фрирен, `Bof_xa`): без ложных скачков маны.
- **Воскрешения и предметы**: Мадока F3/F4, Орочимару F4, `IOS2`/`KI0K` (тег на `u`), Гримуар, Мист-ринг `A18L`, Сакуя R, база (`Trig_MoveToBase_Actions` без создания таймеров).
- Ченжлоги для `3.10.3` пока не писались — оформить ближе к релизу `3.10.3`.
