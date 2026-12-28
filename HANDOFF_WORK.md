# HANDOFF_WORK — Перенос контекста (Работа → Дом)

**Дата:** 2026-12-28  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Версия карты:** `3.10.3` (после `cec07092`)  
**Статус `pjass`:** `cb-audit.cjs` (`pjass +shadow +filter`) — **0 ошибок, 0 предупреждений** (`389 933` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `371 948` строк, UTF-8 BOM + CRLF, `dupGlobals: 0`, `issuesCount: 0`).  
**`cb-crash-scan.cjs` (diff):** `issuesCount: 0`.  
**Сборка карт:** собраны `Choice_Battle_3_10_3.w3x` (`base`) и `Choice_Battle_3_10_3_Beta1.w3x` (`beta1`).  
**`.mix`-паки:** не менялись.

---

## Быстрый старт на домашнем ПК

1. В папке репозитория выполни:
   ```powershell
   git pull origin 3.2
   ```
2. При необходимости проверь JASS и собери тестовую карту:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-audit.cjs
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base
   ```

---

## Что сделано сегодня (2026-12-28, ветка `3.2`)

Выполнен аудит багрепортов из `Hero_Choice_Heal_Chat` (`H02`/`S01`) и полностью реализован **Этап 1** из `docs/CH_Heal_Plan_3.10.3.md` в `map/war3map.j`.

### 1. Исправления из аудита багрепортов (`#2–#9` + `GetRandomEnemyUnitFromGroup`)
- **`GetRandomIntMem`** (`map/war3map.j`, ~L56010): исправлен бесконечный цикл при `simple == lowBound`, когда весь диапазон `[lowBound..highBound]` уже занят в `RandMem` (`else` → `set r=simple; exitwhen true`), плюс инициализирован `local integer r=0`.
- **Усиление лечения `'BfHl'` / `HealAmpHash`** (~L5976, ~L6816): `BF_UnitEx(..., "healamp", ...)` раньше сохранял `HealAmpHash`, но нигде не читался. Добавлены `BF_HealAmpBool` / `BF_HealAmp` и применение в `RecoveryAdjusted` (по шаблону `BF_DmgUp`/`BF_DmgRed`).
- **`CC_UnitEx`** (~L8149): инициализирована `local string order = ""`.
- **`GetRandomEnemyUnitFromGroup`** (~L28895): исправлена опечатка `exitwhen E==null` (могла зациклить функцию), переведена на один линейный проход (reservoir sampling) без утечки группы и локального хэндла (возврат через `n10` после `set res=null`).
- **Проверены и подтверждены исправными в `3.10.3`:** повторное наложение бафов (`CreateBuff`/`SetBuffRemainingDuration`), иммунитет и сброс скорости `SlowUnit` (нативные `Bsl1`–`BslA`), уникальность иконок бафов, ключи комбо `1..6`, отсутствие конфликта `CC_Checker` с нативными CC-бафами.

### 2. Этап 1 оптимизации лечения (`CH_Heal`) и единый `0.05с`-тикер антихила
- **Нативная регенерация HP/MP движка НЕ трогалась и в `.ini` НЕ обнулялась** (сохранены все Spellbook-предметы регена и тултипы).
- **Добавлены глобалки `CH_*`** (~L1032): `CH_HEAL_SPELL/LEECH/ITEM/RETURN/NO_TAG`, `CH_TICK_DT = 0.05`, `CH_HT`, `CH_Watch`, `CH_Work`, `CH_Timer`, `CH_Running`.
- **Добавлен движок `CH_*`** (после `UnitIsAlive`, ~L10625–L10918):
  - `CH_SyncHP(chU)`: синхронизирует `prevHp` в `CH_HT[uid][0]`, чтобы `CH_AntiHealTick` не резал `CH_Heal` повторно.
  - `CH_RecalcMinusHeal(chU)`: пересчитывает `MinusHealHash` напрямую как произведение активных стаков `ReduceHeal` × `0.75` (при активном `'IOb3'` Онидзуки) — **устраняет старый баг `OnizukaSet_ReduceHeal` (`0 * 0.75 = 0`) и погрешность деления**.
  - `CH_Heal(chFrom, chTo, chBase, chFlags)`: единая точка лечения — расчёт через `RecoveryAdjusted`, учёт `chGap = maxHP - curHP`, `HealTextTag` до `SetWidgetLife`, `CH_SyncHP`, кража `50%` реально заблокированного (без оверхила) на 3 стаках Часов Юкирин (`IHYs`) через `CH_Heal(..., CH_HEAL_RETURN)` с защитой от рекурсии.
  - `CH_AntiHealTick` (`0.05с`) + `CH_WatchUnit` / `CH_ScanTick` (`0.5с` в раунде) / `CH_WakeGlobal`: схлопнуты **5 старых `0.01с`-поллеров** (`ReduceHeal2`, `GlobalReduceHeal2`, `HY_ReduceHeal_Periodic`, `OS_ReduceHeal_Periodic`, `SodeNoReduceCR2`, ~L27990–L28090) в один событийный тикер:
    - крутится только при непустой группе `CH_Watch` (где есть активный дебаф или `RecoveryAdjusted(u, 1., true) != 1.`), при пустой группе / вне раунда (`not udg_B or not DU2`) полностью останавливается (`PauseTimer`);
    - **без `SetUnitRegen` и без правки `.ini`** применяет полный множитель `RecoveryAdjusted(u, 1., true)` — как ослабления (`< 1`), так и усиления (`> 1`: `B074`, `I00D`, `DMT2`, `BfHl`, пассивка Буу `>5` ур., Доппель Мории) к нативному регену HP и немигрированным старым хилам;
    - хранит `prevMaxHp` (`CH_HT[uid][1]`) и масштабирует `prevHp` при росте `MaxHP`, полностью исключая ложный хил при надевании предметов на +HP / силу;
    - в таймстопе (`IsUnitInGroup(chU, TSE_G)`) не тикает длительности дебафов у замороженных юнитов, но продолжает работать для кастера таймстопа и незамороженных;
    - на 3 стаках `IHYs` передаёт 50% реально срезанного через `CH_Heal(..., CH_HEAL_RETURN)`; снимает `'IOb3'` / `'IHYs'` / `'IOb5'` через `SafeRemoveUnitAbility`;
    - дополнительно вызывается `CH_WakeGlobal()` в `GlobalReduceHeal()`, `ResistReductionFunction()` и `ResistReductionFunction2()`.
- **Переведены на `CH_Heal` (убран двойной срез):**
  - `Bof_Heal` (~L18315) и `Rem_VampHeal` (~L18931, перелив в щит `SH_RemTmpLife` полностью сохранён).
  - Вампиризм и предметные хилы в `Trig_Text_Damage_Actions`: `MaE3`, `A26K` (AGI), `M1CD`, `IOS4`, `IGlA`/`IPlA`/`I043`, `I04F` (Excalibur), `A06R`, `B06N`.

### 3. Фиксы критов (`Trig_Text_Damage_Actions` и `GilgameshModifiedAttack`)
- В `Trig_Text_Damage_Actions` (~L80905–L80998): добавлено `IsUnitIllusion(c)==false` на все 12 крит-проверок; `GetRandomInt(0,100)` перенесён **после** проверки предмета/способности.
- В `GilgameshModifiedAttack` (~L206270–L206315): добавлена проверка `GetUnitAbilityLevel(newCaster,'A3WR')==0`; `GetRandomInt(0,100)` перенесён **после** проверки предмета/способности.

---

## Что сделать дома
1. Собрать тестовую карту (`cb-build.cjs base` / `beta*`) и проверить в игре:
   - 1-й раунд (`HealRes = -25%`) и Deathmatch (`ResistReductionFunction`): хил `Bof_Heal`, `Rem_VampHeal`, вампиризм Excalibur/`I043`/`IGlA`/`IPlA` режутся ровно 1 раз (без двойного среза), цифры `HealTextTag` совпадают с реальной прибавкой HP.
   - Часы Юкирин (`IHYs`, 1–3 стака): на 3 стаках владелец получает `50%` от реально срезанного (не от оверхила), без зацикливания.
   - Комплект Онидзуки (`IOb3`) + `ReduceHeal` + Соде но Шираюки (`IOb5`): корректно стакаются, паузятся в таймстопе и снимаются по истечении / в конце раунда, а тикер `CH_Timer` останавливается на базе.
   - Криты: иллюзии больше не критуют; у Гильгамеша криты не прокают под `'A3WR'`.
2. При желании перейти к **Этапу 2** из `docs/CH_Heal_Plan_3.10.3.md` (постепенный перевод остальных старых хилов способностей на `CH_Heal(...)`).
