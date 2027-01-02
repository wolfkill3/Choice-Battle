# Verified `game.dll` (1.26) & `UjAPI.dll` Native Internals

All addresses below were verified directly against `game.dll` (base `0x6F000000`) and `UjAPI.dll` (base `0x10000000`).

## 1. Deterministic `float32` Math (`game.dll`)

- WC3 1.26 performs unit state, regen, and elapsed-time math in deterministic software IEEE-754 `float32` (`Math.fround()` in JS):
  - `0x6F6EF000`: float32 add
  - `0x6F6EEEF0`: float32 sub
  - `0x6F6EEE20`: float32 mul
  - `0x6F6EF170`: float32 floor
  - `0x6F6EF330`: `floor(x + 0.5f)` (`0x6FAAE4D0` initialized at runtime to `0x3F000000 = 0.5f`)
  - `0x6F3B2CE0` → `0x6F6EEC70`: `R2I` (truncation toward zero)
  - `0x6F3B2CC0` → `0x6F6EF350`: `I2R`
- Note: Several `CFloat` globals in `.data` (e.g., `0x6FAAE4D0`) are zero on disk and initialized at runtime — check write xrefs (`mov dword ptr [va], imm32`) before reading them from disk.

## 2. Lazy Continuous HP/MP Regeneration (`game.dll`)

- `CUnit` holds two `CRegenObject` refs: Life at `[CUnit + 0x98]`, Mana at `[CUnit + 0xB8]`.
- `CRegenObject` fields: `[+0x78]` stored value (`cur`), `[+0x7C]` regen rate/sec, `[+0x80]` min, `[+0x84]` max, `[+0x70/+0x74]` last flush timestamp.
- **`GetCurrent` (`0x6F4773A0` → `0x6F477180`)**: computes `clamp(cur + regenRate * elapsed, min, max)` on **every** read (`GetWidgetLife` / `GetUnitState(LIFE|MANA)`). Native regen is continuous on read, not quantized to 1-second chunks.
- **`SetCurrent` (`0x6F477350` → `0x6F4A92B0`)**: flushes elapsed regen (`0x6F4A90B0`), applies `delta = newVal - cur`, clamps to `[min, max]`, stores `[+0x78]`, and dispatches state listeners (`0x6F4A9230`).
- **Max HP/MP changes**:
  - Raw `SetMax` (`0x6F477400` → `0x6F4A9390`): flushes regen, updates `[min, max]`, and **clamps** `cur` to `[min, max]` without scaling.
  - Attribute/ratio-preserving max change (`0x6F2790AE`): saves `pct = cur / oldMax`, calls `SetMax`, then sets `cur = floor(newMax * pct + 0.5f)` (`0x6F6EF330`).
  - Flat bonus item max change (`0x6F278F80` case 1): for `delta > 0`, raises `Max` then adds `delta` to `cur`; for `delta <= 0`, adds `delta` to `cur` then lowers `Max`.

## 3. Verified `UjAPI.dll` Natives & Overrides

`UjAPI.dll` registers natives via `0x100803C0` with `cl = 1` (`0x10080540` / `0x100805E5`), overriding several standard `game.dll` natives:

- **`GetUnitState` (`0x10056240` → `0x10103960`)**: supports states `0..7`; for `LIFE (0)` and `MANA (2)` calls `game.dll` `0x6F4773A0` (`[CUnit+0x98]` / `[CUnit+0xB8]`).
- **`SetUnitState` (`0x10056270` → `0x10103C80`)**: clamps `newVal >= 0.0f`, calls `game.dll` `0x6F477350` (`SetCurrent`) for `LIFE`/`MANA` and `0x6F477400` (`SetMax`) for `MAX_LIFE`/`MAX_MANA`; for `UNIT_STATE_LIFE` additionally dispatches event `0xD01E6` on the unit.
- **`MathRealFloor` (`0x1005BB90`)**: widens `float32` → `double` (`cvtps2pd`), calls CRT `floor(double)` (`0x101609C0`), converts back to `float32`.
- **`IsUnitAlive` (`0x10051B00` → `0x100FF4D0`)**: validates agent handle and returns `!((unit[+0x5C] >> 8) & 1)`.
- **`GetUnitAbilityLevel` (`0x10052D70`)**: checks `(abilId & 0xFF000000) == 0x41000000` (`'A'` prefix) → returns `[abil+0x50] + 1`; for non-`'A'` rawcodes (e.g., `'IHYs'`, `'BNC1'`, `'BNC2'`, `'BHSP'`) returns `[abil+0xB0] + 1`.
- **`GetAbilityIntegerLevelField` (`0x10022AD0` → `0x100DD030`)**: for `ABILITY_ILF_TARGET_TYPE` (`'Ncl2'`, `0x4E636C32`) checks `[abil+0x30] == 'ANcl'` (`0x414E636C`), reads `float32 [levelData+0x24]` (`DataB`), and converts to int.

## Armor natives (UjAPI.dll, verified 2027-01-01)
- `GetUnitArmour` (`0x10055AF0`) reads `float32 [unit+0xE0]`; `SetUnitArmour`/`BlzSetUnitArmor` (`0x10055B90` -> `0x101034B0`) write the same `[unit+0xE0]` and call `0x10100420` (refresh). `BlzGetUnitArmor` jumps to `GetUnitArmour`.
- Get/Set are symmetric on the base field, so relative changes must be `SetUnitArmour(u, GetUnitArmour(u)+delta)`. Subtracting `GetUnitBonusRealAttribute(..ARMOUR..)` drifts base armor by -bonus on every call (Excalibur -1232 armor bug).
