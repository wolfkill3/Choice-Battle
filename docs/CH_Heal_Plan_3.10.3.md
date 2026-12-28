# План оптимизации системы лечения (`CH_Heal`) для Choice Battle 3.10.3

## Статус выполнения
- **Этап 1:** ✅ выполнен (`4b22e3d3`, `6e38f735`).
- **Этап 2:** ✅ выполнен (полная миграция оставшихся 134 точек лечения на `CH_Heal`, удаление 4 конфликтующих `0.01с`-поллеров усиления хила, аудит diff и 4 доработки).
- **Этап 3 (опционально, на будущее):** аналогичная событийная система для **маны** (`CH_Mana` / `CH_ExactMP`, замена оставшихся `0.01с`-поллеров регена маны).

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

## Оставлено на будущее (Этап 3, по желанию)
- Аналогичная событийная система для маны (`CH_Mana` / `CH_ExactMP`) и вывод из `0.01с`-поллинга 6 оставшихся мана-таймеров (`BloodSphereMPRegenCast`, `GoldenAmuletMPRegenCast`, `PerfectAmuletMPRegenCast`, `IceBootsRegenCast`, `IceSphereRegenCast`, `MinusManaMoriaCast`).
