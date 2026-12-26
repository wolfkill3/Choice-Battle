---
name: choice-battle-effect-authoring
description: Programmatically create and fix Warcraft 3 Choice Battle .mdx effects and .blp textures (slash arcs, ground scars, dark ground edges, impact flashes, sparks, dust), diagnose stripes/invisible particles from video, package models into .mix with MPQEditor, wire spawns in war3map.j, align range/AoE, and verify both built maps.
---

# Choice Battle Effect Authoring

Use this skill when an effect must be created or repaired at the model/texture level, not merely found in a catalog. Typical work: a new slash arc, a ground cut/scar, scorched or darkened ground, impact flashes and sparks, dust/smoke, removing stripes or side rays, fixing invisible particles, resizing an effect to its real range, and cleaning unused Vegito-style textures from a pack.

This file is self-contained so another agent (for example Gemini) can take it as-is. Project facts below were verified while reworking Vegito Spirit Excalibur; re-verify paths, rawcodes and current model names before editing, because they change.

## 0. Ground rules

- Answer the user in Russian unless they switch language.
- Inspect first: `git status --short`, the relevant function in `map/war3map.j`, and RU/EN table texts before changing anything. Preserve unrelated uncommitted changes; never revert them.
- RU texts go in `table/*.ini`, EN texts in `table/en/*.ini`.
- Never commit until the user explicitly says so. Downloads need permission.
- Textures: no side larger than 512. Ever. A 1024x256 line texture is a bug, replace it with e.g. 512x128.
- `.mix` / `.mpq` archives are modified only with MPQEditor (`H:/mpqeditru64/MPQEditor.exe`). Custom scripts may generate `.mdx` / `.blp` files and read archives, but must never write an MPQ/MIX archive themselves.
- Do not modify a `.mix` while Warcraft III is running. Check processes first; if the game is running, wait or stop and say so.
- Give every revised model/texture a new versioned name (`...Clean8.mdx`, `...Impact6.mdx`). Versioned names prove which build the game loaded and avoid stale-cache arguments. Update the single code reference and verify the old name count is 0 in the ability segment.
- Verify before reporting completion: model in `.mix`, code reference, both built `.w3x` files. State explicitly whether a `.mix` was modified.

## 1. Project map (verify before use)

- Map source: `C:/Games/Choice/images/Choice-Battle` (w3x2lni LNI; on other PCs resolve paths via `node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-inspect.cjs env`). Ability code: `map/war3map.j`. Tables: `table/ability.ini`, `table/en/ability.ini`.
- Asset pack used for Vegito: `C:/Program Files (x86)/Warcraft III/UjAPI/PATCHES/[[[[[[Sakuya.mix`. More leading `[` means higher load priority; check other packs in `UjAPI/PATCHES` for overlapping `Vegito/` entries before blaming a model.
- Build: `node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base` (cross-machine; produces and copies both built `.w3x` maps into WC3 `Maps/Download` and `C:/Games/Choice` / `C:/Choice`). Verify both.
- Reading packs/models/textures: `C:/Games/Choice/AbilityViewer/lib/mpq.cjs` (`MPQ.open`, `mpq.read('(listfile)')`, `mpq.read('Vegito/Name.mdx')`) and `C:/Games/Choice/AbilityViewer/lib/war3-model.js` (`decodeBLP`, `getBLPImageData`).
- Video frames: `C:/Users/Maksim/Downloads/ffmpeg/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe` and `ffprobe.exe` next to it.
- Keep generator scripts and previews in a fresh `%TEMP%` folder per task (for example `%TEMP%/vegito-r-<topic>`), not in the repo, unless the user asks to keep them.

## 2. Diagnose from video before touching assets

When the user sends a video or screenshot, look at it; do not guess the layer.

```powershell
$dir = Join-Path $env:TEMP 'effect-diagnosis'
New-Item -ItemType Directory -Force $dir | Out-Null
& $ffprobe -v error -show_entries format=duration -of default=nw=1 $video
& $ffmpeg -y -v error -i $video -vf 'fps=10,scale=960:-1' (Join-Path $dir 'frame_%03d.png')
& $ffmpeg -y -v error -framerate 10 -i (Join-Path $dir 'frame_%03d.png') -vf 'scale=480:-1,tile=4x5:margin=4:padding=4' -fps_mode vfr (Join-Path $dir 'contact_%02d.png')
```

View the contact sheets. Note exactly when the artifact appears (slash swing, impact tick, lingering ground phase) and where (center line, sides, far end). Then list every effect spawned by the ability, by tick, from `war3map.j`:

```powershell
Select-String -Path map/war3map.j -Pattern 'AddSpecialEffect' -Context 2,8 | Select-Object -First 30   # narrow to the ability function first
```

Stripes/rays lesson: the same-looking artifact had five different sources across iterations. Check all of them before editing:

1. Drawn into the ground-scar texture itself (cracks/rays radiating from the center line in `SpiritExcaliburGroundScar.blp`).
2. A separate edge-wave layer (`SpiritExcaliburEdgeWaves.mdx`, spawned on its own tick) drawing dark waves along both sides.
3. Long rectangular scorched-ground patches (two full-length strips read as stripes).
4. Random ground patches using a texture whose alpha does not fade to zero at the borders (`SpiritExcaliburInk.blp`, border alpha max 228): every patch quad shows its rectangular edge.
5. Periodic modulation inside the line texture, plus dust emitters along the sides.

Rule: identify the layer by spawn tick and by inspecting the model (section 4), then remove/repair only that layer. Changing textures by trial and error wastes the user's test cycles.

## 3. Inspect textures: color and alpha separately

Extract every texture of the involved models from the `.mix`, decode BLP to PNG with color composited on a dark background on the left and alpha as grayscale on the right, and view them zoomed. Also compute:

- dimensions (must be <= 512 per side),
- border alpha mean/max (a patch/particle texture must fade to ~0 at all borders, otherwise quads show hard rectangular edges),
- alpha profile along the length in the center band (periodic dips/peaks = visible stripes along a line),
- alpha bands top-to-bottom (a line texture should be symmetric and fade at both long edges).

Known Vegito textures after cleanup: Aura 512x512, Debris 256x256, Dust 512x512, Flare 512x512, GroundScarClean4 512x128, Ink 256x512, Slash 512x256, Spark 512x128. Ink is the dangerous one: strong pattern, alpha reaches the border; never use it for soft ground patches.

Regenerating a line/scar texture:

- Keep the central beam: match the old texture's center brightness and width so the cut still reads the same.
- Remove side rays/cracks completely; do not just darken them.
- Fade alpha smoothly to zero at every edge with a smoothstep; a hard alpha cutoff looks like a sharply cropped rectangle in game (this exact mistake was rejected).
- No periodic brightness/alpha modulation along the length.
- Encode as BLP1 reusing a known-good BLP template/encoder path from the project, then decode the result back and re-check dimensions, border alpha and profile before packaging. Send the user the preview PNG when they ask what the texture looks like.

## 4. Inspect MDX models as binary chunks

An `.mdx` is `MDLX` plus chunks: 4-byte tag, uint32 size, payload. Relevant chunks: `VERS`, `MODL`, `SEQS`, `MTLS`, `TEXS`, `TXAN`, `GEOS`, `GEOA`, `BONE`, `PIVT`, `PRE2`, `RIBB`.

- `SEQS`: 132-byte records, name in first 80 bytes, start/end ms at +80/+84. Know the Birth length; particle tracks are timed against it (section 6).
- `TEXS`: 268-byte records, texture path at +4..264. A listed texture is not necessarily used.
- `MTLS` + `GEOS`: determine which texture each geoset actually renders (material -> texture index, filter mode). `PRE2` determines which texture each emitter uses. Audit actually-used textures, not listed ones.
- `PIVT`: float triples; emitter/bone object ids index into pivots. Pivot x-range tells you the model's length (for example dust pivots x=0..1980, impact pivots x=0..1800).
- Model bounds times spawn scale plus spawn offset must equal the intended visual end. Example: slash radius 2145 at scale 1.02 ends at 2187, overshooting a ground cut ending near 1752; scale 0.82 ends near 1758 and matches. Compute this instead of eyeballing.
- `BONE` entries are not size-prefixed like `PRE2`/`GEOS` entries; parse them as a node record (96 bytes: name 8..88, objectId 88, parent 92, flags 96) followed by geoset/geosetAnim ids and tracks. Splitting BONE by its first dword corrupts the walk.

Prefer clone-and-patch over generating a model from scratch: read a working model from the `.mix`, transform only the needed chunk entries (usually `PRE2`, sometimes `TEXS` path), rebuild chunk headers with correct sizes, write a new versioned file. For genuinely new geometry (arc slash, dark ground edge), generate geosets programmatically (section 5) but copy material/texture/sequence structure from a working model.

## 5. Generating geometry effects

### Slash arc (side-visible)

- Build a multi-level arc: several radial bands (levels) from inner to outer radius, each band a strip of segments (for example 6 segments, theta -5..92 degrees, row fractions 0/0.3/0.7/1), with per-level color/alpha.
- Use one clean slash texture with scrolling `TXAN` (KTAT translation track) for motion. Layering Flare/Aura/Ink textures on the arc produced thin branch-like artifacts; a single Slash texture with scroll looked clean.
- Spawn on the swing tick with yaw = ability angle, slight Z offset, `birth` animation, time scale about 1.85, remove after about 0.42 s. Scale so the arc end matches the ground cut end (section 4).

### Ground scar / cut line

- One flat geoset strip along +X with UV 0..1 across the regenerated line texture (section 3), plus optional dust emitters (section 6).
- Align length to real damage range: model length x spawn scale x + spawn offset = range. For Vegito R: range 1800, scar spawned at +69 along the angle with x-scale 0.85.
- Width scale controls thickness; 0.85 was too thick, 0.60 read right. Change width without changing length.

### Dark uneven ground edge (preferred over random spots)

- The user rejected random scorched spots and long rectangular strips. What worked: one continuous dark, uneven fringe around the cut line with smooth alpha falloff to the edges, generated as a strip mesh whose edge width/alpha varies irregularly along the length (deterministic pseudo-random per segment), textured with a soft dust texture, spawned at Z=1 under the scar, same length/width scale as the scar.
- If scorched patches are explicitly requested: many small irregular patches, never two long full-length rectangles, only textures whose alpha fades to zero at borders (Dust/Aura/Debris, never Ink), darker and weaker with distance from the line.

## 6. Particle emitters (PRE2): the invisible-flash traps

PRE2 entry layout (verified): entry size at +0, name at 8..88, objectId at 88, parent at 92, node flags at 96, then emitter fields at q=100: speed q+0, variation q+4, latitude q+8, gravity q+12, life q+16, emission rate q+20, length q+24, width q+28, filter mode q+32, rows q+36, cols q+40, head/tail q+44, tail length q+48, time q+52, segment colors q+56 (9 floats, 3 RGB stops), segment alphas as bytes q+92..94, segment scaling floats q+95/q+99/q+103, textureId q+155, squirt q+159, priority q+163, replaceableId q+167, animation tracks from q+171.

Tracks are tag + key count + interpolation + globalSeqId, then keys (time ms + value; KP2E/KP2V have 1 float per key, KGRT 4, others 3; interpolation > 1 adds in/out tangents).

Hard lessons, check every one when particles are missing or wrong:

1. `KP2E` (emission rate track) overrides the base emission rate. WaveYellow/WaveBlack flashes had base rate raised but KP2E keys all 0, so nothing emitted. Always set KP2E keys, not only the base field.
2. Track times are model milliseconds and must fit the sequence that actually plays. Impact Birth is 0..300 ms, but flash KP2E ramped up at 520 ms, so flashes never appeared. Put full rate at the first keys (for example keys at 0/20/520/760 ms with values 0/rate/rate/0 only if Birth covers it; otherwise front-load: value = rate from the second key). Remember spawn time scale compresses this further.
3. `KP2V` is visibility; a 0 key hides the emitter regardless of rate.
4. Filter mode: 0 = blend, 1 = additive. Black particles are invisible with additive; yellow additive particles wash out inside a bright beam. Black-yellow flashes/sparks that must read against a golden cut need blend mode for both, yellow starting bright (about 1.0/0.84/0.14) and ending near black (about 0.05/0.03/0) across the three color stops.
5. Deleting emitters by texture deletes everything using that texture. Removing Dust emitters to kill side smoke also removed the black WaveBlack flashes (they use the Dust texture) and the wanted brown dust. Filter by emitter name prefix, not only by texture.
6. Dust brightness saturates: 20 overlapping emitters at alpha 165, then 100, still looked too bright. What read correctly: alpha about 58/40/0, dark brown colors (about 0.22/0.14/0.08 fading down), scaling about 45/95/150, rate 9 in both base field and KP2E.
7. Full-length coverage: check pivot x positions and per-emitter KP2E. Far-end dust emitters originally had rate 8 vs 24-30 near the start, so dust looked absent at the far end. Equalize rate along the whole length. Sparks originally stopped at x=944 of 1800; clone spark emitters onto later pivots (rename, point objectId at an existing later pivot) to reach the end.
8. Brown dust, black flashes and yellow sparks are separate requests. Do not trade one for another; the user asked for brown dust along the full length AND black-yellow sparks/flashes (not smoke).

Reference emitter sets for Vegito R after fixes: dust 20 emitters (both sides, x=0..1980), WaveBlack 9 + WaveYellow 9 flashes (x=40..1800), Rift sparks 13 including center (x up to 1800). Rates that were visible: black 28, yellow 26, sparks 45 (center 60), all in KP2E and base field, blend filter.

## 7. Wiring the spawn in JASS

Pattern used for every layer (keep Time Stop registration):

```jass
set EFF=AddSpecialEffect("Vegito\\SpiritExcaliburGroundScarClean8.mdx",x+69*Cos(a),y+69*Sin(a))
call SetSpecialEffectYaw(EFF,a*bj_RADTODEG)
call SetSpecialEffectMatrixScale(EFF,0.85,0.60,1.00)
call SetSpecialEffectAnimation(EFF,"birth")
call SetSpecialEffectTimeScale(EFF,1.00)
call SetSpecialEffectVertexColour(EFF,255,255,255,255)
if TSE_On then
    call TSE_EffFreeze(EFF)
endif
call RemoveEffect(EFF,3.15,false,CreateTimer())
```

- Patch code by anchored replacement inside the ability function segment only; assert the replacement count is exactly 1 and fail loudly otherwise. Beware backslash escaping in scripts: search for the model file name, not the full escaped path, when counting.
- Range/AoE honesty: ability table `Rng`/`Area`, tooltip text, Alt ring registration (`CBS_RngSet`), damage enumeration radius and visual length must all agree. Vegito R: range 1800, AoE radius 300 (diameter 600), `VgR1` Rng=1800, Area=300. A ring that does not match the real hit area is a bug the user will spot.

## 8. Packaging into .mix and building

1. Generate versioned `.mdx`/`.blp` files in the task temp folder; log size and sha256 prefix.
2. Confirm Warcraft III is not running. Wait for MPQEditor to be closed and the `.mix` size/mtime stable before and after each operation.
3. Add with MPQEditor only:

```powershell
& 'H:\mpqeditru64\MPQEditor.exe' add $mix $model 'Vegito\SpiritExcaliburImpact6.mdx' /c /r
& 'H:\mpqeditru64\MPQEditor.exe' delete $mix 'Vegito\SpiritExcaliburGroundScar.blp'
```

4. Verify the `.mix`: read `(listfile)`, assert each new entry appears exactly once, read it back and compare size/hash with the prepared file, and re-inspect emitters/textures from the packed copy (counts, KP2E values, pivot coverage, texture dimensions <= 512).
5. Patch `war3map.j` references (section 7), then build with `node .agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts/cb-build.cjs base`.
6. Verify both built `.w3x` files: open each as MPQ, read `war3map.j`, assert new model names present once and old names absent in the ability segment. Retry a few times with short sleeps if the build is still flushing files.
7. Report: what changed visually, which models/textures were added or removed, whether the `.mix` was modified, that both maps were rebuilt and verified, and ask the user to fully restart Warcraft III before testing. Do not claim a visual result you have not seen; the user's video is the visual test.

## 9. Removing unused textures safely

- Audit actually-used textures across the active models only (materials/geosets + emitters), plus direct code/table references. Listed-but-unused TEXS entries do not keep a texture alive; models no longer spawned do not either, but say so explicitly.
- Before deleting anything, copy the files out of the pack to a backup folder (for example `C:/Games/Choice/backups/vegito-unused-textures-2026-12-20`) with a manifest: name, size, dimensions, sha256. Verify the backup exists before the first delete.
- Delete via MPQEditor, one file at a time, waiting for stability between operations. Afterwards list remaining textures of the hero and confirm every one is <= 512 per side and still referenced.
- If a still-spawned model lists a deleted texture in TEXS (even unused), either repoint that TEXS entry to a surviving texture in a new versioned model or keep the texture. Vegito Impact listed the deleted 1024 scar texture; it was repointed to the 512 Clean4 texture in Impact2+.

## 10. Final checklist

- [ ] Artifact layer identified from video + spawn ticks, not guessed.
- [ ] Textures <= 512, border alpha ~0, no periodic stripes, smooth fade, central beam preserved.
- [ ] Model bounds x scale + offset = real range; width/thickness as requested; slash end matches cut end.
- [ ] Emitters: KP2E set (not only base rate), track times inside Birth, KP2V visible, filter mode correct for black/yellow, coverage to the far end, dust dim enough.
- [ ] No random ground spots / long strips unless explicitly requested; dark uneven edge preferred.
- [ ] Versioned model names; code references updated with count assertions; old names gone from the segment.
- [ ] `.mix` changed only via MPQEditor, game not running, packed files hash-verified.
- [ ] Range/AoE/ring/tooltip/damage radius all agree.
- [ ] Unused textures backed up with manifest before deletion.
- [ ] Map rebuilt via `cb-build.cjs base`; both `.w3x` verified; user told to fully restart the game; no commit unless asked.
