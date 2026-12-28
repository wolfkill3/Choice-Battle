# HANDOFF_WORK — Перенос контекста (Дом ↔ Работа)

**Дата:** 2026-12-28  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Версия карты:** `3.10.3`  
**Статус `pjass`:** `cb-audit.cjs` (`pjass +shadow +filter`) — **0 ошибок** (`389 938` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `371 848` строк, UTF-8 BOM + CRLF, `dupGlobals: 0`).  
**`cb-crash-scan.cjs` (diff):** `issuesCount: 0` (104 функции).  
**Сборка карт:** после Этапа 2 карта ещё **не пересобиралась** — нужно собрать на рабочем/домашнем ПК и протестировать в игре.  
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

Полностью реализованы **Этап 1** (`4b22e3d3`, `6e38f735`) и **Этап 2** плана [docs/CH_Heal_Plan_3.10.3.md](docs/CH_Heal_Plan_3.10.3.md) — в полном соответствии с архитектурой `CH_Heal` из `Hero_Choice_Heal_Chat` (`H01`/`H02`/`S01`), но без рискованного обнуления нативного регена в `.ini`.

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

### 2. Опционально после тестов (Этап 3)
- Если система HP пройдёт тесты без багов — можно по желанию перенести на ту же событийную схему **ману** (`CH_Mana` / `CH_ExactMP`) и убрать оставшиеся 6 `0.01с`-поллеров маны (`BloodSphereMPRegenCast`, `GoldenAmuletMPRegenCast`, `PerfectAmuletMPRegenCast`, `IceBootsRegenCast`, `IceSphereRegenCast`, `MinusManaMoriaCast`).
- Ченжлоги для `3.10.3` пока не писались — оформить ближе к релизу `3.10.3`.
