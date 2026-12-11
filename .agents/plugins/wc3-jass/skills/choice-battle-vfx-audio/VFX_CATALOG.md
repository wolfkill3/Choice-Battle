# Choice Battle — VFX & Model Catalog

Generated: 2026-12-06T17:44:46.059Z | Total models: **6324** (Used in map: **4098**, Unused: **2226**)

## Quick CLI Queries (`cb-vfx-catalog.cjs`)

```powershell
$tk = ".agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts"
node "$tk/cb-vfx-catalog.cjs" stats
node "$tk/cb-vfx-catalog.cjs" find --kind effect --type slash --color purple --unused
node "$tk/cb-vfx-catalog.cjs" find --kind effect --type ring --shape flat --limit 15
node "$tk/cb-vfx-catalog.cjs" find --kind character --hero Hit
node "$tk/cb-vfx-catalog.cjs" find --trait particles,additive --size small --q fire
```

## By Kind

| Key | Count |
| --- | ---: |
| `effect` | 5746 |
| `character` | 567 |
| `prop` | 6 |
| `ui` | 5 |

## By Pack

| Key | Count |
| --- | ---: |
| `ChoiceModels` | 5874 |
| `ChoiceModelsMinipack38` | 448 |
| `resource` | 2 |

## By Shape

| Key | Count |
| --- | ---: |
| `volumetric` | 2526 |
| `flat` | 1517 |
| `particle_only` | 1012 |
| `elongated` | 848 |
| `tall` | 421 |

## By Size

| Key | Count |
| --- | ---: |
| `medium` | 2058 |
| `small` | 1274 |
| `none` | 1012 |
| `large` | 900 |
| `huge` | 561 |
| `tiny` | 519 |

## By Lifecycle

| Key | Count |
| --- | ---: |
| `oneshot` | 2542 |
| `loop` | 2102 |
| `staged` | 1039 |
| `animated_unit` | 567 |
| `other` | 74 |

## By Trait

| Key | Count |
| --- | ---: |
| `particles` | 3825 |
| `additive` | 3742 |
| `translucent` | 2413 |
| `billboard` | 1936 |
| `ribbons` | 495 |
| `lights` | 119 |

## By Color

| Key | Count |
| --- | ---: |
| `white` | 565 |
| `blue` | 465 |
| `red` | 360 |
| `yellow` | 202 |
| `purple` | 107 |
| `green` | 99 |
| `black` | 44 |
| `pink` | 27 |
| `orange` | 6 |
| `gold` | 3 |

## By Visual Type & Examples (Effects)

| Type | Total | Sample Paths |
| --- | ---: | --- |
| `flash` | 1394 | `-!pundun!-.mdx`, `0397.mdx`, `1028.mdx` |
| `nature` | 626 | `0881.mdx`, `123 (1081).mdx`, `123 (1219).mdx` |
| `ring` | 318 | `-!pundun!-.mdx`, `123 (1219).mdx`, `123 (1220).mdx` |
| `smoke` | 282 | `0763.mdx`, `Abilities\Spells\Human\StormBolt\StormBoltMissile.mdx`, `Abilities\Spells\Orc\Purge\PurgeBuffTarget.mdx` |
| `fire` | 270 | `123 (1081).mdx`, `123 (1219).mdx`, `123 (1220).mdx` |
| `space` | 269 | `1 (153).mdx`, `Abilities\Spells\Human\Defend\DefendCaster.mdx`, `Abilities\Spells\Human\DivineShield\DivineShieldTarget.mdx` |
| `dark` | 200 | `-!pundun!-.mdx`, `Abilities\Spells\Demon\DarkConversion\ZombifyTarget.mdx`, `Abilities\Spells\Demon\DarkPortal\DarkPortalTarget.mdx` |
| `earth` | 192 | `Abilities\Weapons\AncientProtectorMissile\AncientProtectorMissile.mdx`, `Ace\AceRef_new3.mdx`, `AH (234).mdx` |
| `wave` | 181 | `221.mdx`, `3shadowassault(lightzi)wave.mdx`, `Abilities\Spells\Human\Blizzard\BlizzardTarget.mdx` |
| `impact` | 159 | `Aizen\[A]hit-white-guangxiao.mdx`, `ap\[Plagiat]Effect359.mdx`, `ap\[Plagiat]Effect393.mdx` |
| `holy` | 117 | `62.mdx`, `Ace\[A]Holy_Fire_Slam3.mdx`, `Aizen\bankaimess-XunHuan.mdx` |
| `weapon` | 110 | `Abilities\Spells\Items\StaffOfSanctuary\Staff_Sanctuary_Target.mdx`, `Abilities\Weapons\Axe\AxeMissile.mdx`, `Akaza\ByakuranMiniDragon.mdx` |
| `lightning` | 100 | `acg_Wenzhang_huoyan.mdx`, `AH (108).mdx`, `AH (440).mdx` |
| `decal` | 89 | `AH (51).mdx`, `Aizen\fire-boom-new-red.mdx`, `Akaza\fire-boom-new-blue.mdx` |
| `trail` | 79 | `107.mdx`, `AH (1357).mdx`, `AH (1358).mdx` |
| `water` | 75 | `Akame\ZK-SM_XL8.mdx`, `BlackGoku\FBT-dilie2.mdx`, `BloodEX-Special.mdx` |
| `aura` | 72 | `Ace\buff_fire.mdx`, `Aizen\AZ_LCDark_W2_buff.mdx`, `Aizen\Buff_zi.mdx` |
| `explosion` | 60 | `0763.mdx`, `AH (44).mdx`, `Aizen\fire-boom-new-red.mdx` |
| `wind` | 59 | `Abilities\Spells\Other\Tornado\TornadoElemental.mdx`, `Abilities\Spells\Other\Tornado\TornadoElementalSmall.mdx`, `AFB (1887).mdx` |
| `ice` | 52 | `Abilities\Spells\Human\Blizzard\BlizzardTarget.mdx`, `Abilities\Weapons\LichMissile\LichMissile.mdx`, `bof\bingdong.mdx` |
| `orb` | 47 | `(By XeSHTeG)Genkidama_Goku.mdx`, `0763.mdx`, `Abilities\Spells\Orc\Reincarnation\ReincarnationTarget.mdx` |
| `beam` | 46 | `Afb_LightningWave.mdx`, `AH (51).mdx`, `Akaza\FSAeff (194).mdx` |
| `shield` | 45 | `atom shield.mdx`, `Christmas Tree.mdx`, `DeadMaster\Effect_C (42).mdx` |
| `projectile` | 42 | `Abilities\Weapons\Arrow\ArrowMissile.mdx`, `Abilities\Weapons\Bolt\BoltImpact.mdx`, `Abilities\Weapons\CannonTowerMissile\CannonTowerMissile.mdx` |
| `slash` | 36 | `123 (814).mdx`, `123 (815).mdx`, `123 (816).mdx` |
| `blood` | 25 | `Aizen\red-blood-ball.mdx`, `ap\!blood-special.mdx`, `ap\[Plagiat]Effect187.mdx` |
| `wings` | 21 | `Alucard\FSAeff (84).mdx`, `bof\Mercury Lamp-18.mdx`, `bof\Mercury Lamp-27.mdx` |
| `dash` | 20 | `Abilities\Spells\NightElf\Blink\BlinkCaster.mdx`, `Abilities\Spells\NightElf\Blink\BlinkTarget.mdx`, `dash sfx.mdx` |
| `tornado` | 11 | `Abilities\Spells\NightElf\Cyclone\CycloneTarget.mdx`, `Abilities\Spells\Other\Tornado\Tornado.mdx`, `Abilities\Spells\Other\Tornado\TornadoElemental.mdx` |
| `energy` | 8 | `ap\[Plagiat]Effect28.mdx`, `Buff_Mana.mdx`, `Energy Shield.mdx` |
| `pillar` | 7 | `Autumn_Column.mdx`, `cubcle.mdx`, `cubcle_var2.mdx` |
| `portal` | 7 | `Mystogan\Accelerator Gate Yellow.mdx`, `Others\Effect_B (57).mdx`, `Others\File00004805.mdx` |
| `meteor` | 6 | `Abilities\Spells\NightElf\Starfall\StarfallCaster.mdx`, `Abilities\Spells\NightElf\Starfall\StarfallTarget.mdx`, `meteor.mdx` |
| `electric` | 5 | `Violet Spark by Deckai.mdx`, `war3mapimported\Blue Spark by Deckai2.mdx`, `war3mapimported\plasma mortar revized.mdx` |
| `poison` | 4 | `Buff_Poison.mdx`, `DBRPG (291).mdx`, `war3mapimported\Acid Ex.mdx` |
| `time` | 4 | `Horologium.mdx`, `war3mapimported\Horologium.mdx`, `File00000709.mdx` |
| `summon` | 3 | `Abilities\Spells\Human\Avatar\AvatarCaster.mdx`, `Others\Tilt_Pet.mdx` |
| `chain` | 2 | `war3mapimported\Chain Prison.mdx` |
