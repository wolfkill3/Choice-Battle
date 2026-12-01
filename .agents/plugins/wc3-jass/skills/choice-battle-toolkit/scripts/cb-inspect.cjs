'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const [cmd, ...args] = process.argv.slice(2);

function loadSections(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  const txt = fs.readFileSync(filePath, 'utf8');
  for (const blk of txt.split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
    const m = blk.match(/^\[([A-Za-z0-9]{4})\]/);
    if (m) map.set(m[1], blk);
  }
  return map;
}

function field(blk, key) {
  if (!blk) return '';
  const m = blk.match(new RegExp(`^${key}\\s*=\\s*(\\{[\\s\\S]*?\\}|\\[=\\[[\\s\\S]*?\\]=\\]|\\[\\[[\\s\\S]*?\\]\\]|"[^"]*"|[^\\r\\n]+)`, 'm'));
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

function getJassIndex() {
  const jassPath = path.join(env.repoRoot, 'map', 'war3map.j');
  const st = fs.statSync(jassPath);
  const hash = crypto.createHash('md5').update(jassPath).digest('hex').slice(0, 10);
  const cachePath = path.join(os.tmpdir(), `cb-jass-index-${hash}.json`);
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (cached.mtimeMs === st.mtimeMs && cached.size === st.size) return cached;
    } catch {}
  }
  const lines = fs.readFileSync(jassPath, 'utf8').split(/\r?\n/);
  const fns = {};
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    const fm = l.match(/^function\s+(\w+)\s+takes/);
    if (fm) { cur = { name: fm[1], start: i + 1, end: i + 1 }; continue; }
    if (cur && l === 'endfunction') { cur.end = i + 1; fns[cur.name] = [cur.start, cur.end]; cur = null; }
  }
  const idx = { mtimeMs: st.mtimeMs, size: st.size, totalLines: lines.length, fns };
  try { fs.writeFileSync(cachePath, JSON.stringify(idx)); } catch {}
  return idx;
}

function cmdEnv() {
  console.log(JSON.stringify(env, null, 2));
}

function cmdHero(query) {
  if (!query) { console.error('Usage: cb-inspect hero <name|rawcode>'); process.exit(1); }
  const units = loadSections(path.join(env.repoRoot, 'table', 'unit.ini'));
  const abilsRu = loadSections(path.join(env.repoRoot, 'table', 'ability.ini'));
  const idx = getJassIndex();
  const qLow = query.toLowerCase();
  const matches = [];
  for (const [id, blk] of units) {
    const name = field(blk, 'Name');
    const tip = field(blk, 'Tip');
    const prop = field(blk, 'Propernames');
    if (id.toLowerCase() === qLow || name.toLowerCase().includes(qLow) || tip.toLowerCase().includes(qLow) || prop.toLowerCase().includes(qLow)) {
      if (!/^Primary\s*=/m.test(blk) && id.toLowerCase() !== qLow) continue;
      const abils = [];
      for (const k of ['heroAbilList', 'abilList']) {
        const raw = field(blk, k).replace(/"/g, '');
        if (!raw) continue;
        for (const a of raw.split(',').map(s => s.trim()).filter(s => s.length === 4)) {
          if (/^(AInv|Wome|TSkr|AT\d\d|Aloc|Arav)$/.test(a)) continue;
          const ab = abilsRu.get(a);
          abils.push({ id: a, name: field(ab, 'Name').slice(0, 35), rng: field(ab, 'Rng').slice(0, 30), area: field(ab, 'Area').slice(0, 25), cool: field(ab, 'Cool').slice(0, 25) });
        }
      }
      matches.push({ id, name, tip, proper: prop, model: field(blk, 'file'), abilities: abils });
    }
  }
  const fns = Object.entries(idx.fns)
    .filter(([n]) => n.toLowerCase().includes(qLow))
    .slice(0, 30)
    .map(([n, [s, e]]) => `${n}:${s}-${e}`);
  console.log(JSON.stringify({ heroes: matches.slice(0, 4), functions: fns }, null, 2));
}

function cmdAbility(id) {
  if (!id || id.length !== 4) { console.error('Usage: cb-inspect ability <4charRawcode>'); process.exit(1); }
  const ru = loadSections(path.join(env.repoRoot, 'table', 'ability.ini')).get(id);
  const en = loadSections(path.join(env.repoRoot, 'table', 'en', 'ability.ini')).get(id);
  const jass = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);
  const refs = [];
  const needle = `'${id}'`;
  for (let i = 0; i < jass.length && refs.length < 25; i++) {
    if (jass[i].includes(needle)) refs.push(`${i + 1}: ${jass[i].trim().slice(0, 90)}`);
  }
  console.log(JSON.stringify({
    id,
    parent: field(ru, '_parent'),
    name: field(ru, 'Name'),
    rng: field(ru, 'Rng'),
    area: field(ru, 'Area'),
    cool: field(ru, 'Cool'),
    cost: field(ru, 'Cost'),
    ruUbertip: field(ru, 'Ubertip').slice(0, 320),
    enUbertip: field(en, 'Ubertip').slice(0, 320),
    jassRefs: refs
  }, null, 2));
}

function cmdFn(name) {
  if (!name) { console.error('Usage: cb-inspect fn <FunctionName>'); process.exit(1); }
  const idx = getJassIndex();
  const range = idx.fns[name];
  if (!range) {
    const low = name.toLowerCase();
    const similar = Object.keys(idx.fns).filter(n => n.toLowerCase().includes(low)).slice(0, 20);
    console.log(JSON.stringify({ found: false, similar }, null, 2));
    process.exit(1);
  }
  const lines = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);
  const [s, e] = range;
  const maxShow = 140;
  console.log(`// ${name} (lines ${s}-${e}, ${e - s + 1} lines)`);
  for (let i = s - 1; i < Math.min(e, s - 1 + maxShow); i++) {
    console.log(`${i + 1}: ${lines[i]}`);
  }
  if (e - s + 1 > maxShow) console.log(`... (${e - s + 1 - maxShow} more lines)`);
}

if (cmd === 'env') cmdEnv();
else if (cmd === 'hero') cmdHero(args[0]);
else if (cmd === 'ability') cmdAbility(args[0]);
else if (cmd === 'fn') cmdFn(args[0]);
else {
  console.log('Usage: node cb-inspect.cjs <env|hero|ability|fn> [args]');
  process.exit(1);
}
