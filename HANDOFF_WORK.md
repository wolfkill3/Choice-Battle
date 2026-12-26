# HANDOFF_WORK — Перенос контекста (Работа → Дом)

**Дата:** 2026-12-21  
**Репозиторий:** `Choice-Battle` (`https://github.com/wolfkill3/Choice-Battle.git`), ветка **`3.2`**  
**Последний запушенный коммит с кодом:** `a631045f` (`Fix ScrChan registrations, Cell/Gengetsu/TSrs/Dante/Neji/Bee, Frieren Q3/Q4/T2`)  
**Статус `pjass`:** `pjass +shadow +filter` — **0 ошибок, 0 предупреждений** (`377 966` строк: `common.j` + `Blizzard.j` + `map/war3map.j` `359 981` строк, UTF-8 BOM + CRLF).  
**`LANG_DATA`:** `node tools/lang/gen.js .` — `idsOnlyInEN: 0`, `enWithCyrillic: 0`.  
**Сборка:** `Choice_Battle_3_10.w3x` (`base`) и `Choice_Battle_3_10_Beta6.w3x` (`beta6`) успешно собраны на рабочем ПК.  
**`.mix`-паки:** не менялись.

---

## Быстрый старт на домашнем ПК

1. В папке репозитория выполни:
   ```powershell
   git pull origin 3.2
   ```
2. Собери карты локально после пулла:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs beta6
   ```
   *(В `cb-build.cjs` аргумент строго `beta6`, без пробела.)*
3. При необходимости проверить окружение:
   ```powershell
   node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-inspect.cjs env
   ```

---

## Что сделано сегодня (ветка `3.2`)

Коммиты за сессию: `19642f76` → `74b5c174` → `a631045f`.

### 1. Сакуя и резист времени (`19642f76`)
- Sakuya `G`: реверсы, разрез Kamehameha Гоку, очистка умерших дамми снарядов/волн.
- Класс Time Resistant (`'TSrs'`) выдан Dante, Black Goku, Archetype Earth.

### 2. Фрирен (`Frieren`) (`74b5c174`, `a631045f`)
- **`R` slow (`Frieren_R_Slow`):** дамми `h019` + `'FrSl'` заменены на `SlowUnit(caster,target,0.6,0.,3.,0.,false)`; `'FrSl'` удалён из `SH_AbOrd` и обеих `table/*/ability.ini`.
- **`T2` (`Frieren_T2_Pull`):** выход блинком как из `T` Жерара (`Altaris`) — `IssueImmediateOrder(u,"stop")` вызывается раз в `0.08` сек и только при `TSE_CasterOrder(u)!=0` (вместо безусловного вызова каждые `0.02` сек). При блинке дальше `450` от шара цель отпускается.
- **`Q3` (`FrC1`, `Frieren_Q3_Explode` / `Frieren_Q3_Beam`):**
  - урон по врагам рядом исправлен с `0.7` на **`0.6 * lvl * INT`** (`0.6 / 1.2 / 1.8 / 2.4 / 3.0 * INT`);
  - удалён скрытый DoT от луча (`call Frieren_Q3_Dot(caster,x,y)`);
  - RU + EN тултипы `[FrC1]` синхронизированы.
- **`Q4` (`FrK1`, `Frieren_Q4_Act` / `Frieren_Q4_Damage` / `Frieren_Q4_Tick`):**
  - 1-й удар по **каждому конкретному врагу**: **`5.0 * INT + 10% MAX_MANA`**, последующие удары: **`0.4 * INT + 0.5% MAX_MANA`** (итого за 17 тиков: `11.4 * INT + 18.0% MAX_MANA` вместо `19.55 * INT + 25.5% MAX_MANA`);
  - оглушение уменьшается по каждой цели: `0.3` сек на 1-м ударе, затем `−0.05` сек за каждый следующий до минимума **`0.1` сек** (`0.3 → 0.25 → 0.20 → 0.15 → 0.10`);
  - `hitG` и его `HH`-ключи корректно очищаются при завершении (`FlushChildHashtable` + `DestroyGroup`);
  - RU + EN тултипы `[FrK1]` синхронизированы.

### 3. Генгецу (`Gengetsu`) (`74b5c174`, `a631045f`)
- **`Q`:** шаг урона `Gengetsu_Q_DamageStep = .125` (`+0.5 / +0.625 / +0.75 / +0.875 / +1.0 * INT` за заряд), шаг дальности `Gengetsu_Q_RangeStep = 125.0` (живое кольцо в `CBS_RangeTick` подхватывает автоматически); RU + EN тултипы обновлены.
- **`G2` (`Gengetsu_G2_Cast`):** добавлен запуск перезарядки `Gengetsu_Core_StartCooldown` (с fallback `30.0` сек).

### 4. Time Resistant (`'TSrs'`) (`a631045f`)
- Работает первые **`3.0` сек** таймстопа (`TSE_ResElapsed`).
- Замедление линейно растёт с **`25%` до `100%`**, после чего герой полностью замораживается.
- Обновлены RU + EN тултипы `[TSrs]`.

### 5. Селл (`Cell`) (`a631045f`)
- **`Q` и `G` (`WaveCancelled`):** `if waveFront==null then return false` (исправлены `CastGulickGun2`, `Cell_G_Act2` и 7 других заряжаемых волн).
- **`E` (`DestructoDisk`):** исправлен визуальный баг лишней кнопки `E` — `'A10B'` остаётся скрытым для сохранения КД, а `'A20B'`/`'A30B'` добавляются только на время активности и удаляются после использования / в конце раунда.

### 6. Система `ScrChan` и анимации (`a631045f`)
- **Данте:** зарегистрированы Sword `R` (`'A0DK'`, `root`, `2/3/4/5/6` сек) и Gun `W` (`'A0DI'`, `slow`, `2.1` сек); сохранены анимации Sword `E`/`R` и Gun `W`.
- **Неджи `E` (`'A3G2'`), Киллер Би `W` (`'A0QR'`), Урахара (`'A0BC'`), Хичиго `E` (`'A0MC'`):** возвращены анимации; `'A0MC'` зарегистрирован в `ScrChanHT` (`curse`, `3/4/5/6/7` сек).
- **Кизару `T` (`'A0KR'`):** убран из `ScrChanHT` (не является каналом), проверка в `YasakaniNoMagatamaCast2` заменена на `u==null or not UnitIsAlive(u)`.
- **Полный аудит всех 48 игровых функций с `ScrChanActive(`** — добавлены 6 отсутствовавших регистраций в `ScrChanHT`:
  - `'A01X'` — Enel `T` (*Raigo*, `channel`, `2.0` сек) — было полностью сломано;
  - `'A34E'` — Neji `W` (*Counter Stance*, `channel`, `3.0` сек) — было полностью сломано;
  - `'SNW1'` — Sinon `W` (*Machine Pistol*, `channel`, `1.0/1.5/2.0/2.5/3.0` сек) — было полностью сломано;
  - `'A0JD'` — Broly `Q` (*Lariat Express*, `curse`, `1.0` сек) — обрывалось из-за несовпадения ордера `"curse"` vs `"channel"`;
  - `'A0KH'` — Gaara `R` (*Gokusamaiso*, `channel`, `4.0` сек) — настоящий hold-ченнел, добавлен в `ScrChan`;
  - `'A1FD'` — Scathach `Q` (*Wisdom of Dun Scaith*, `channel`, `5.0` сек) — настоящий hold-ченнел, добавлен в `ScrChan`.
- Несоответствий `ScrChanOrd` vs `SH_AbOrd`: **`0`** из 36 записей.
- Вне `ScrChan` осталась только **`Gojo T` (`Gojo_T_Act2`, `OrderId("tornado")`)** — работает напрямую на родном ордере WC3.

---

## Что можно сделать дома (опционально)
- Дополнить `Changelog_3.10_RU.txt` и `Changelog_3.10_EN.txt` (в `Downloads` на рабочем ПК, вне git) сегодняшними правками по Фрирен (`R`, `Q3`, `Q4`, `T2`), Селлу (`Q`, `G`, `E`) и `ScrChan`.
- При желании перевести `Gojo T` (`OrderId("tornado")`) на `ScrChan`.
- Протестировать в игре: `Q4` / `T2` / `Q3` Фрирен, `A01X` Энеля, `A34E` Неджи, `SNW1` Синон, `A0KR` Кизару, `Q`/`G`/`E` Селла, `G2`/`Q` Генгецу.
