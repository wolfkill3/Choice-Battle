'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const outDir = path.resolve(__dirname, '..', '..', 'choice-battle-vfx-audio');
const catalogJsonPath = path.join(outDir, 'vfx-catalog.json');
const catalogMdPath = path.join(outDir, 'VFX_CATALOG.md');

const GENERIC_FOLDERS = new Set([
  'abilities', 'effects', 'heroeffect', 'spells', 'bof', 'crainax',
  'war3mapimported', 'war3mapimported1', 'objects', 'environment',
  'model', 'models', 'other', 'others', 'port', 'portraits', 'portraits2',
  'ui', 'emotes', 'fonts', 'thl', 'ap', 'aztextures', 'textures',
  'replaceabletextures', 'sound', 'voice', 'terrainart', 'resource'
]);

const TYPE_RULES = [
  ['slash', /\b(slash|slashing|cut|cleave|crescent|blade_?wave|sword_?wave|arc)\b/i],
  ['beam', /\b(beam|laser|ray|kamehameha|galick|final_?flash|railgun)\b/i],
  ['projectile', /\b(projectile|missile|bullet|arrow|dart|kunai|shuriken|shot|orb_?fly|spear_?throw|fireball|bolt)\b/i],
  ['explosion', /\b(explo|explosion|blast|boom|burst|detonat|nova|eruption)\b/i],
  ['impact', /\b(impact|hit|strike|clash|smash|slam|crush)\b/i],
  ['ring', /\b(ring|circle|halo|rune|seal|magic_?circle|sigil|array|annulus)\b/i],
  ['aura', /\b(aura|buff|empower|mode|form|transformation|super_?saiyan|kaio)\b/i],
  ['shield', /\b(shield|barrier|dome|aegis|guard|protect|bubble|ward)\b/i],
  ['trail', /\b(trail|ribbon|afterimage|wake|streak)\b/i],
  ['dash', /\b(dash|blink|teleport|flash_?step|rush|charge|leap|warp_?step)\b/i],
  ['portal', /\b(portal|gate|rift|vortex|warp|wormhole|black_?hole)\b/i],
  ['chain', /\b(chain|tether|bind|shackle|rope|whip)\b/i],
  ['weapon', /\b(sword|blade|katana|scythe|spear|lance|staff|axe|hammer|bow|gun|dagger|weapon)\b/i],
  ['summon', /\b(summon|spawn|conjure|avatar|clone|golem|familiar|pet)\b/i],
  ['decal', /\b(decal|ground|crack|crater|mark|stamp|footprint|scorch|fissure)\b/i],
  ['wave', /\b(wave|shockwave|pulse|ripple|surge|tsunami|tide)\b/i],
  ['orb', /\b(orb|sphere|ball|core|globe|spirit_?bomb|genkidama|rasengan)\b/i],
  ['pillar', /\b(pillar|column|spike|spire|beam_?up|geyser|tower)\b/i],
  ['tornado', /\b(tornado|cyclone|whirlwind|twister|spiral|hurricane|maelstrom)\b/i],
  ['lightning', /\b(lightning|thunder|thunderbolt|arc_?lightning|zap)\b/i],
  ['smoke', /\b(smoke|dust|mist|fog|cloud|steam|fume|vapor)\b/i],
  ['flash', /\b(flash|flare|glint|glow|shine|sparkle|glitter|twinkle|lens)\b/i],
  ['wings', /\b(wing|wings|feather|feathers|pinion)\b/i],
  ['meteor', /\b(meteor|comet|asteroid|starfall|falling_?star)\b/i],
  ['fire', /\b(fire|flame|burn|inferno|blaze|ember|pyro|magma|lava|fiery|scorching)\b/i],
  ['ice', /\b(ice|frost|freeze|frozen|snow|glacier|cryo|cold|icicle|blizzard)\b/i],
  ['water', /\b(water|aqua|hydro|ocean|rain|splash|droplet|bubble)\b/i],
  ['wind', /\b(wind|air|aero|gale|gust|breeze|zephyr)\b/i],
  ['earth', /\b(earth|rock|stone|mud|sand|geo|terra|crystal|gem|boulder)\b/i],
  ['nature', /\b(nature|leaf|leaves|flower|petal|cherry|sakura|vine|thorn|wood|forest|plant|lotus)\b/i],
  ['poison', /\b(poison|venom|toxic|acid|plague|blight|sludge|miasma)\b/i],
  ['dark', /\b(dark|shadow|void|abyss|evil|demon|cursed|night|soul|ghost|necrom|umbral)\b/i],
  ['blood', /\b(blood|crimson|gore|vamp|hematic|sanguine)\b/i],
  ['holy', /\b(holy|light|divine|angel|sacred|radiant|celestial|sun|solar|heaven)\b/i],
  ['space', /\b(space|cosmos|cosmic|galaxy|nebula|star|astral|moon|lunar|dimension)\b/i],
  ['time', /\b(time|chrono|clock|temporal|hour|sandglass)\b/i],
  ['electric', /\b(electric|electro|shock|static|volt|plasma|spark)\b/i],
  ['energy', /\b(energy|ki|chakra|mana|reiatsu|spirit|force|psi|psychic|arcane)\b/i]
];

const COLOR_RULES = [
  ['red', /\b(red|crimson|scarlet|ruby|blood|vermilion)\b/i],
  ['blue', /\b(blue|azure|cobalt|sapphire|navy|cerulean)\b/i],
  ['cyan', /\b(cyan|aqua|teal|turquoise|ice_?blue|sky_?blue)\b/i],
  ['green', /\b(green|emerald|jade|lime|fel|venom)\b/i],
  ['purple', /\b(purple|violet|indigo|amethyst|lavender)\b/i],
  ['pink', /\b(pink|rose|sakura|magenta|fuchsia)\b/i],
  ['yellow', /\b(yellow|amber|lemon)\b/i],
  ['gold', /\b(gold|golden|divine_?light)\b/i],
  ['orange', /\b(orange|fiery|tangerine)\b/i],
  ['white', /\b(white|silver|ivory|snow|pale)\b/i],
  ['black', /\b(black|obsidian|pitch|void_?dark)\b/i]
];

function walkMdx(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkMdx(full, base, out);
    } else if (/\.mdx$/i.test(ent.name) && !/_portrait\.mdx$/i.test(ent.name)) {
      const rel = path.relative(base, full).replace(/\//g, '\\');
      out.push({ rel, full, pack: path.basename(base), size: fs.statSync(full).size });
    }
  }
  return out;
}

function buildUsedSet(repoRoot) {
  const usedPaths = new Set();
  const usedBasenames = new Set();

  const addRef = (raw) => {
    const norm = raw.trim().replace(/\//g, '\\').replace(/^\\+/, '').toLowerCase();
    if (!norm) return;
    usedPaths.add(norm);
    const base = path.basename(norm, path.extname(norm));
    if (base) usedBasenames.add(base);
  };

  const jassPath = path.join(repoRoot, 'map', 'war3map.j');
  if (fs.existsSync(jassPath)) {
    const jass = fs.readFileSync(jassPath, 'utf8');
    for (const m of jass.matchAll(/"([^"\r\n]+\.md[xl])"/gi)) {
      addRef(m[1].replace(/\\\\/g, '\\'));
    }
  }

  for (const iniName of ['unit.ini', 'ability.ini', 'buff.ini', 'item.ini']) {
    const iniPath = path.join(repoRoot, 'table', iniName);
    if (!fs.existsSync(iniPath)) continue;
    const ini = fs.readFileSync(iniPath, 'utf8');
    for (const m of ini.matchAll(/([^\s"=,;<>]+\.md[xl])/gi)) {
      addRef(m[1]);
    }
    for (const m of ini.matchAll(/"([^"\r\n]+\.md[xl])"/gi)) {
      addRef(m[1]);
    }
  }

  return { usedPaths, usedBasenames };
}

function parseMdx(fullPath) {
  const res = {
    valid: false,
    seqs: [],
    textures: [],
    verts: 0,
    bones: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    maxDim: 0,
    hasParticles: false,
    hasRibbons: false,
    hasLights: false,
    hasBillboard: false,
    hasAdditive: false,
    hasTranslucent: false
  };

  try {
    const buf = fs.readFileSync(fullPath);
    if (buf.length < 8 || buf.slice(0, 4).toString('ascii') !== 'MDLX') {
      return res;
    }
    res.valid = true;

    const mn = [1e9, 1e9, 1e9];
    const mx = [-1e9, -1e9, -1e9];
    let off = 4;

    while (off + 8 <= buf.length) {
      const tag = buf.slice(off, off + 4).toString('ascii');
      const sz = buf.readUInt32LE(off + 4);
      const chunkStart = off + 8;
      const chunkEnd = Math.min(buf.length, chunkStart + sz);

      if (tag === 'SEQS') {
        for (let p = chunkStart; p + 132 <= chunkEnd; p += 132) {
          const name = buf.slice(p, p + 80).toString('utf8').replace(/\0.*$/, '').trim().toLowerCase();
          if (name) res.seqs.push(name);
        }
      } else if (tag === 'TEXS') {
        const cnt = Math.floor((chunkEnd - chunkStart) / 268);
        for (let i = 0; i < cnt; i++) {
          const o = chunkStart + i * 268;
          if (buf.readUInt32LE(o) !== 0) continue;
          const name = buf.slice(o + 4, o + 264).toString('utf8').replace(/\0.*$/, '').trim();
          if (name) res.textures.push(name);
        }
      } else if (tag === 'MTLS') {
        let p = chunkStart;
        while (p + 16 <= chunkEnd) {
          const msz = buf.readUInt32LE(p);
          if (msz < 16 || p + msz > chunkEnd) break;
          const mEnd = p + msz;
          if (p + 20 <= mEnd && buf.slice(p + 12, p + 16).toString('ascii') === 'LAYS') {
            const lCount = buf.readUInt32LE(p + 16);
            let lp = p + 20;
            for (let i = 0; i < lCount && lp + 8 <= mEnd; i++) {
              const lsz = buf.readUInt32LE(lp);
              if (lsz < 8 || lp + lsz > mEnd) break;
              const filterMode = buf.readUInt32LE(lp + 4);
              if (filterMode === 3 || filterMode === 4) res.hasAdditive = true;
              else if (filterMode === 1 || filterMode === 2) res.hasTranslucent = true;
              lp += lsz;
            }
          }
          p = mEnd;
        }
      } else if (tag === 'GEOS') {
        let p = chunkStart;
        while (p + 4 <= chunkEnd) {
          const gsz = buf.readUInt32LE(p);
          if (gsz < 8 || p + gsz > chunkEnd) break;
          const gbuf = buf.slice(p + 4, p + gsz);
          const vi = gbuf.indexOf('VRTX');
          if (vi >= 0 && vi + 8 <= gbuf.length) {
            const cnt = gbuf.readUInt32LE(vi + 4);
            if (vi + 8 + cnt * 12 <= gbuf.length) {
              res.verts += cnt;
              for (let i = 0; i < cnt; i++) {
                const base = vi + 8 + i * 12;
                for (let a = 0; a < 3; a++) {
                  const v = gbuf.readFloatLE(base + a * 4);
                  if (Number.isFinite(v)) {
                    if (v < mn[a]) mn[a] = v;
                    if (v > mx[a]) mx[a] = v;
                  }
                }
              }
            }
          }
          p += gsz;
        }
      } else if (tag === 'BONE' || tag === 'HELP') {
        let p = chunkStart;
        while (p + 96 <= chunkEnd) {
          const nsz = buf.readUInt32LE(p);
          if (nsz < 96) break;
          const step = nsz + (tag === 'BONE' ? 8 : 0);
          if (p + step > chunkEnd) break;
          const flags = buf.readUInt32LE(p + 92);
          res.bones++;
          if ((flags & 0x78) !== 0) res.hasBillboard = true;
          p += step;
        }
      } else if (tag === 'PRE2') {
        if (chunkEnd > chunkStart) res.hasParticles = true;
      } else if (tag === 'RIBB') {
        if (chunkEnd > chunkStart) res.hasRibbons = true;
      } else if (tag === 'LITE') {
        if (chunkEnd > chunkStart) res.hasLights = true;
      }

      const nextOff = off + 8 + sz;
      if (nextOff <= off) break;
      off = nextOff;
    }

    if (res.verts > 0 && mn[0] <= mx[0]) {
      res.dx = +(mx[0] - mn[0]).toFixed(1);
      res.dy = +(mx[1] - mn[1]).toFixed(1);
      res.dz = +(mx[2] - mn[2]).toFixed(1);
      res.maxDim = +Math.max(res.dx, res.dy, res.dz).toFixed(1);
    }
  } catch (_) {
    // Keep partial/invalid result safely without crashing
  }

  return res;
}

function classifyModel(entry, mdx, used) {
  const rel = entry.rel;
  const relLow = rel.toLowerCase();
  const base = path.basename(rel, path.extname(rel));
  const baseLow = base.toLowerCase();
  const firstSeg = rel.includes('\\') ? rel.split('\\')[0] : null;
  const heroTag = firstSeg && !GENERIC_FOLDERS.has(firstSeg.toLowerCase()) ? firstSeg : null;

  const hasSeq = (re) => mdx.seqs.some(s => re.test(s));
  const hasWalk = hasSeq(/\bwalk\b/);
  const hasCombatSeq = hasSeq(/\b(attack|spell|decay)\b/);

  let kind = 'effect';
  if (/(^|\\)portraits?2?\\/i.test(relLow) || /_portrait\.mdx$/i.test(relLow)) {
    kind = 'portrait';
  } else if (/^(ui|emotes|fonts)\\/i.test(relLow)) {
    kind = 'ui';
  } else if (hasWalk && hasCombatSeq && mdx.verts >= 120 && mdx.bones >= 5) {
    kind = 'character';
  } else if (
    (/^(environment|objects)\\/i.test(relLow) || /\b(tree|rock|crate|barrel|building|tower|wall|gate|chair|table|prop|doodad)\b/i.test(baseLow)) &&
    !mdx.hasParticles && !mdx.hasRibbons
  ) {
    kind = 'prop';
  }

  let shape = 'volumetric';
  if (mdx.verts === 0) {
    shape = 'particle_only';
  } else {
    const maxXY = Math.max(mdx.dx, mdx.dy);
    const minXY = Math.min(mdx.dx, mdx.dy);
    if (mdx.dz <= 0.25 * maxXY) shape = 'flat';
    else if (mdx.dz >= 1.7 * maxXY) shape = 'tall';
    else if (minXY > 0 && maxXY >= 2.2 * minXY) shape = 'elongated';
  }

  let size = 'none';
  if (mdx.verts > 0) {
    if (mdx.maxDim < 60) size = 'tiny';
    else if (mdx.maxDim < 180) size = 'small';
    else if (mdx.maxDim < 450) size = 'medium';
    else if (mdx.maxDim < 1000) size = 'large';
    else size = 'huge';
  }

  const hasBirth = hasSeq(/\bbirth\b/);
  const hasStand = hasSeq(/\bstand\b/);
  const hasDeath = hasSeq(/\bdeath\b/);
  let lifecycle = 'other';
  if (kind === 'character') lifecycle = 'animated_unit';
  else if (hasBirth && hasStand && hasDeath) lifecycle = 'staged';
  else if ((hasBirth || hasDeath) && !hasStand) lifecycle = 'oneshot';
  else if (hasStand) lifecycle = 'loop';

  const traits = [];
  if (mdx.hasParticles) traits.push('particles');
  if (mdx.hasRibbons) traits.push('ribbons');
  if (mdx.hasLights) traits.push('lights');
  if (mdx.hasBillboard) traits.push('billboard');
  if (mdx.hasAdditive) traits.push('additive');
  if (mdx.hasTranslucent) traits.push('translucent');

  const texText = mdx.textures.map(t => path.basename(t, path.extname(t))).join(' ');
  const searchBlob = `${rel.replace(/[\\/_.-]+/g, ' ')} ${texText.replace(/[\\/_.-]+/g, ' ')}`;

  const types = [];
  for (const [tag, re] of TYPE_RULES) {
    if (re.test(searchBlob)) types.push(tag);
  }

  const colors = [];
  for (const [col, re] of COLOR_RULES) {
    if (re.test(searchBlob)) colors.push(col);
  }

  const usedInMap = used.usedPaths.has(relLow) || used.usedBasenames.has(baseLow);

  return {
    path: rel,
    pack: entry.pack,
    kb: Math.round(entry.size / 1024),
    kind,
    shape,
    size,
    lifecycle,
    types,
    colors,
    traits,
    heroTag,
    verts: mdx.verts,
    bones: mdx.bones,
    maxDim: mdx.maxDim,
    usedInMap
  };
}

function incCount(map, key) {
  map[key] = (map[key] || 0) + 1;
}

function computeStats(items) {
  const byKind = {};
  const byPack = {};
  const byShape = {};
  const bySize = {};
  const byLifecycle = {};
  const byType = {};
  const byColor = {};
  const byTrait = {};
  let usedCount = 0;
  let unusedCount = 0;

  for (const it of items) {
    incCount(byKind, it.kind);
    incCount(byPack, it.pack);
    incCount(byShape, it.shape);
    incCount(bySize, it.size);
    incCount(byLifecycle, it.lifecycle);
    for (const t of it.types) incCount(byType, t);
    for (const c of it.colors) incCount(byColor, c);
    for (const tr of it.traits) incCount(byTrait, tr);
    if (it.usedInMap) usedCount++;
    else unusedCount++;
  }

  const sortObj = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));

  return {
    total: items.length,
    usedInMap: usedCount,
    unused: unusedCount,
    byKind: sortObj(byKind),
    byPack: sortObj(byPack),
    byShape: sortObj(byShape),
    bySize: sortObj(bySize),
    byLifecycle: sortObj(byLifecycle),
    byType: sortObj(byType),
    byColor: sortObj(byColor),
    byTrait: sortObj(byTrait)
  };
}

function renderMarkdown(catalog) {
  const s = catalog.totals;
  const lines = [];
  lines.push('# Choice Battle — VFX & Model Catalog');
  lines.push('');
  lines.push(`Generated: ${catalog.generatedAt} | Total models: **${s.total}** (Used in map: **${s.usedInMap}**, Unused: **${s.unused}**)`);
  lines.push('');
  lines.push('## Quick CLI Queries (`cb-vfx-catalog.cjs`)');
  lines.push('');
  lines.push('```powershell');
  lines.push('$tk = ".agents/plugins/wc3-jass/skills/choice-battle-toolkit/scripts"');
  lines.push('node "$tk/cb-vfx-catalog.cjs" stats');
  lines.push('node "$tk/cb-vfx-catalog.cjs" find --kind effect --type slash --color purple --unused');
  lines.push('node "$tk/cb-vfx-catalog.cjs" find --kind effect --type ring --shape flat --limit 15');
  lines.push('node "$tk/cb-vfx-catalog.cjs" find --kind character --hero Hit');
  lines.push('node "$tk/cb-vfx-catalog.cjs" find --trait particles,additive --size small --q fire');
  lines.push('```');
  lines.push('');

  const addTable = (title, obj) => {
    lines.push(`## ${title}`);
    lines.push('');
    lines.push('| Key | Count |');
    lines.push('| --- | ---: |');
    for (const [k, v] of Object.entries(obj)) {
      lines.push(`| \`${k}\` | ${v} |`);
    }
    lines.push('');
  };

  addTable('By Kind', s.byKind);
  addTable('By Pack', s.byPack);
  addTable('By Shape', s.byShape);
  addTable('By Size', s.bySize);
  addTable('By Lifecycle', s.byLifecycle);
  addTable('By Trait', s.byTrait);
  addTable('By Color', s.byColor);

  lines.push('## By Visual Type & Examples (Effects)');
  lines.push('');
  lines.push('| Type | Total | Sample Paths |');
  lines.push('| --- | ---: | --- |');
  const effects = catalog.items.filter(x => x.kind === 'effect');
  for (const [typeName, count] of Object.entries(s.byType)) {
    const samples = effects
      .filter(x => x.types.includes(typeName))
      .slice(0, 3)
      .map(x => `\`${x.path}\``)
      .join(', ');
    lines.push(`| \`${typeName}\` | ${count} | ${samples || '-'} |`);
  }
  lines.push('');

  return lines.join('\n');
}

function cmdBuild() {
  const t0 = Date.now();
  const used = buildUsedSet(env.repoRoot);
  const allEntries = [];
  for (const d of env.modelDirs) {
    walkMdx(d, d, allEntries);
  }

  let validCount = 0;
  let invalidCount = 0;
  const items = [];

  for (const ent of allEntries) {
    const mdx = parseMdx(ent.full);
    if (mdx.valid) validCount++;
    else invalidCount++;
    items.push(classifyModel(ent, mdx, used));
  }

  const totals = computeStats(items);
  const catalog = {
    generatedAt: new Date().toISOString(),
    packs: env.modelDirs,
    parseStats: { valid: validCount, invalid: invalidCount },
    totals,
    items
  };

  fs.mkdirSync(outDir, { recursive: true });
  const jsonLines = [
    `{"generatedAt":${JSON.stringify(catalog.generatedAt)},"packs":${JSON.stringify(catalog.packs)},"parseStats":${JSON.stringify(catalog.parseStats)},"totals":${JSON.stringify(catalog.totals)},"items":[`,
    items.map(it => JSON.stringify(it)).join(',\n'),
    ']}'
  ];
  fs.writeFileSync(catalogJsonPath, jsonLines.join('\n'), 'utf8');
  fs.writeFileSync(catalogMdPath, renderMarkdown(catalog), 'utf8');

  const elapsedMs = Date.now() - t0;
  console.log(JSON.stringify({
    elapsedMs,
    catalogJsonPath,
    catalogMdPath,
    parseStats: catalog.parseStats,
    totals
  }, null, 2));
}

function loadCatalog() {
  if (!fs.existsSync(catalogJsonPath)) {
    console.error('Catalog not found. Run: node cb-vfx-catalog.cjs build');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(catalogJsonPath, 'utf8'));
}

function cmdStats() {
  const catalog = loadCatalog();
  console.log(JSON.stringify({
    generatedAt: catalog.generatedAt,
    packs: catalog.packs,
    parseStats: catalog.parseStats,
    totals: catalog.totals
  }, null, 2));
}

function cmdFind(args) {
  const opts = {
    kind: null,
    types: [],
    colors: [],
    shape: null,
    size: null,
    lifecycle: null,
    traits: [],
    hero: null,
    pack: null,
    unused: false,
    used: false,
    q: null,
    limit: 30
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--kind') opts.kind = (args[++i] || '').toLowerCase();
    else if (a === '--type') opts.types = (args[++i] || '').toLowerCase().split(',').filter(Boolean);
    else if (a === '--color') opts.colors = (args[++i] || '').toLowerCase().split(',').filter(Boolean);
    else if (a === '--shape') opts.shape = (args[++i] || '').toLowerCase();
    else if (a === '--size') opts.size = (args[++i] || '').toLowerCase();
    else if (a === '--lifecycle') opts.lifecycle = (args[++i] || '').toLowerCase();
    else if (a === '--trait') opts.traits = (args[++i] || '').toLowerCase().split(',').filter(Boolean);
    else if (a === '--hero') opts.hero = (args[++i] || '').toLowerCase();
    else if (a === '--pack') opts.pack = (args[++i] || '').toLowerCase();
    else if (a === '--unused') opts.unused = true;
    else if (a === '--used') opts.used = true;
    else if (a === '--q') opts.q = (args[++i] || '').toLowerCase();
    else if (a === '--limit') opts.limit = Math.max(1, parseInt(args[++i] || '30', 10) || 30);
  }

  const catalog = loadCatalog();
  const matches = catalog.items.filter(it => {
    if (opts.kind && it.kind !== opts.kind) return false;
    if (opts.shape && it.shape !== opts.shape) return false;
    if (opts.size && it.size !== opts.size) return false;
    if (opts.lifecycle && it.lifecycle !== opts.lifecycle) return false;
    if (opts.hero && (!it.heroTag || it.heroTag.toLowerCase() !== opts.hero)) return false;
    if (opts.pack && it.pack.toLowerCase() !== opts.pack) return false;
    if (opts.unused && it.usedInMap) return false;
    if (opts.used && !it.usedInMap) return false;
    if (opts.q && !it.path.toLowerCase().includes(opts.q)) return false;
    for (const t of opts.types) {
      if (!it.types.includes(t)) return false;
    }
    for (const c of opts.colors) {
      if (!it.colors.includes(c)) return false;
    }
    for (const tr of opts.traits) {
      if (!it.traits.includes(tr)) return false;
    }
    return true;
  });

  console.log(JSON.stringify({
    totalMatches: matches.length,
    shown: Math.min(matches.length, opts.limit),
    results: matches.slice(0, opts.limit)
  }, null, 2));
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'build') cmdBuild();
else if (cmd === 'stats') cmdStats();
else if (cmd === 'find') cmdFind(rest);
else {
  console.log('Usage: node cb-vfx-catalog.cjs <build | stats | find [--kind K] [--type t1,t2] [--color c1,c2] [--shape S] [--size S] [--lifecycle L] [--trait tr1,tr2] [--hero H] [--pack P] [--unused|--used] [--q substr] [--limit N]>');
  process.exit(1);
}
