# План оптимизации системы лечения (`CH_Heal`) для Choice Battle 3.10.3

## Статус выполнения
- **Этап 1:** ✅ выполнен (`4b22e3d3`, `6e38f735`).
- **Этап 2:** ✅ выполнен (`a0196395` — полная миграция оставшихся 134 точек лечения на `CH_Heal`, удаление 4 конфликтующих `0.01с`-поллеров усиления хила, аудит diff и 4 доработки).
- **Этап 3:** ✅ выполнен (`85a6e8e8` + аудит-фиксы: `CH_Mana`/`CH_FlushMP`, объединение всех 11 `0.01с`-поллеров маны и 2 последних `0.01с`-поллеров HP `Essence2`/`FrozenCast2` в `CH_AntiHealTick`, перевод оставшихся 10 точек маны, фиксы `ByakuranFMove`/`YujiD_Target_Periodic`/`CH_WatchUnit`/`CH_SyncMP`).

## Цель
Уйти от разрозненного `0.01с`-поллинга изменения HP (`if CurrentHP > PreviousHP`) к единой точке лечения `CH_Heal(...)` и одному событийному тикеру `0.05с` (для нативного регена HP и длительностей дебафов), чтобы:
1. Убрать двойной срез и двойное усиление хила.
2. Синхронизировать реальный хил, `HealTextTag` (без оверхила), кражу 50% реально заблокированного хила Часами Юкирин (`IHYi`, 3 стака) и панель характеристик (`ResistTxt[17]`).
3. Убрать все 9 старых `0.01с`-поллеров HP (`ReduceHeal2`, `GlobalReduceHeal2`, `HY_ReduceHeal_Periodic`, `OS_ReduceHeal_Periodic`, `SodeNoReduceCR2`, `BuuPassiveRegenCast`, `SunVongolaRegenCast`, `OrihimeFCast`, `MoriaDoppelCast`).

## Что реализовано

### Этап 1 ✅
- Единая функция `CH_Heal(chFrom, chTo, chBase, chFlags)` с расчётом через `RecoveryAdjusted`, обрезкой по `chGap`, `HealTextTag`, `CH_SyncHP` и кражей `50%` фактически заблокированного хила на 3 стаках Часов Юкирин (`CH_HEAL_RETURN`).
- Схлопнуты 5 `0.01с`-поллеров антихила в событийный `CH_AntiHealTick` (`0.05с`) с `prevMaxHp`, паузой дебафов в таймстопе и остановкой на базе.
- Переведены `Bof_Heal`, `Rem_VampHeal`, вампиризм и предметные хилы в `Trig_Text_Damage_Actions`.
- Исправлены `GetRandomIntMem`, `BfHl`/`HealAmpHash`, `CC_UnitEx`, `GetRandomEnemyUnitFromGroup`, криты (`IsUnitIllusion` + порядок `GetRandomInt` + `'A3WR'==0` у Гильгамеша).

### Этап 2 ✅
- Переведены все оставшиеся **134 точки лечения** в `map/war3map.j` (88 чистых пар + 46 составных/особых: воскрешения, сейвы, модифицированные автоатаки, HP+MP блоки, `SabracFAct`, `KimimaroHeal_Act`, `MadokaE2_Death`, `SakuyaCast` и т.д.).
- Отключены 4 старых `0.01с`-поллера усиления хила в `Trig_Multup_Actions` (`BuuPassiveRegenCast`, `SunVongolaRegenCast`, `OrihimeFCast`, `MoriaDoppelCast`), убран конфликт двойного усиления и петли обратной связи с `CH_AntiHealTick`; Доппель Мории (`'H00Q'`) подключён в `CH_AntiHealTick` / `CH_ScanTick` / `CH_WakeGlobal`.
- Добавлен `CH_SyncHP` на бонусах MaxHP (`Bof_xa`, `Frieren_T1_Bonus`, `Guy_E_Act`) и на раннем выходе `chNet <= 0.` в `CH_Heal`.
- Попутно исправлены баги: `SteelVoidsCast2` (хил за каждого врага по тултипу `A0G0`), `GungnirCast2` (`c,c` → `u,u`), `GoldenAppleCast3` (`E` → `u` и `GetWidgetLife` → `GetWidgetMana` в мане), `SabracFAct` (`myCustomMana2` → `CH_Heal`), `VergilQ_ModifAttack` (единый `CH_Heal` и `B06N` `0.4`), `MadokaF3_Periodic` (`UnitRemoveBuffs` до `CH_Heal`), `MadokaE2_Death` (`OwnerOf(newCaster)` вместо `OwnerOf(E)`).
- Нативный реген HP/MP движка в `.ini` намеренно **не трогался** (сохранены все Spellbook-предметы, кража Казумы и тултипы).

### Этап 3 ✅
- Добавлены `CH_SyncMP` и `CH_Mana(chFrom, chTo, chBase, chFlags)` (`CH_MP_SPELL`, `CH_MP_ITEM`, `CH_MP_NO_TAG`) с расчётом через `RecoveryAdjusted(..., false)`, обрезкой по `chGap`, `HealTextTag(..., "ManaRes")` и синхронизацией `prevMp`/`prevMaxMp` (`CH_HT` ключи `3`/`4`).
- Обновлён `RecoveryAdjusted(..., false)`: использует `refValue`, добавлены `not LoadBoolean(HH, refId, 9595)` для `'HIc2'`, Доппель Мории для `Hero[pid]`, `'I043'`/`'KIL8'` `* 1.15` (не стакается с `'IGlA'`/`'KI1I'`/`'IPlA'`/`'KI1K'` `* 1.10`) и `'A25F'` рядом с `'A26F'` (`0%`).
- Все 11 старых `0.01с`-поллеров маны (`BloodSphereMPRegenCast`, `GoldenAmuletMPRegenCast`, `PerfectAmuletMPRegenCast`, `IceBootsRegenCast`, `IceSphereRegenCast`, `MinusManaMoriaCast`, `FrozenMinusManaIchigoCast`, `FrozenMinusManaSS3Cast`, `FrozenMinusManaCast3`, `FrozenMinusManaCast`, `FrozenManaCast`) переведены на `CH_AntiHealTick` (`0.05с`, ключи `5`/`6`/`7` для `'A26F'`/`'A25F'`/`'A15F'`) с учётом `HRHash`, `prevMaxMp`, паузы в таймстопе и гардом `if not udg_B` в `FrozenMinusManaCast3`.
- Добавлен `CH_SyncMP` в `Bof_xa`, `HomuraRefundMana`, `HomuraChangeForm` (вместе с `CH_SyncHP`), `Frieren_T1_Bonus` и `FrFmana`.
- Переведены все 52 игровые точки восстановления маны (оставлены `myCustomMana2` только в UI `TimeAct` и `-he`), попутно исправлены баги `MadokaF3`/`F4` (`MaxLife` → `MaxMana`), `OrochimaruF4Cast3` (`mh` → `mm`) и `Trig_Text_Damage_Actions` (`IOS2`/`KI0K`: `c` → `u`).
- **Аудит Этапа 3 + добивка `BNC1`/`BNC2`:**
  - Добавлен `CH_FlushMP` в начало `CH_Mana` (защита скидки расхода MP `myCustomMana3` при мгновенном `CH_Mana` в тот же тик), перенесён `CH_Mana` до `UnitAddAbility('A15F')` в `FrozenManaCast`, добавлен `CH_SyncMP` во все 8 воскрешений (9 точек), Изанаги Данзо (с `CH_SyncHP`), fallback `HomuraChangeForm`, `ShikaiAizenCast2`, `LevelSixCast2`.
  - В `CH_WatchUnit` закрыто `0.05с` слепое окно инициализации ключей `3`/`4` для юнитов, уже находящихся в `CH_Watch`.
  - Убран `0.01с`-поллер `Essence2` (`'BNC1'`, Некроз -> `CH_WatchUnit`), в `FrozenCast2` (`'BNC2'`, Обморожение) снят дублирующий HP-поллинг и DoT-таймер замедлен с `0.01с` до `0.05с` (+ `CH_WatchUnit`).
  - Переведены последние 10 точек восстановления маны (`A3WT`/`A4WT`/`SH_MadaraF`, `ZeroPoint`, `PowerDownBroly`, `ManaDrain2`, `ShieldaECast`, `WRinCast2`, `Death_Master_Drain`/`Heal`, `ByakuranFMove`, `YujiD_Target_Periodic`) и исправлены баги `ByakuranFMove` (`RemoveSavedHandle` → `RemoveSavedReal`) и `YujiD_Target_Periodic` (`hp_persent` → `mp_persent`).
