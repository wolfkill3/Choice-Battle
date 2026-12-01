'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const [cmd, ...args] = process.argv.slice(2);

function readSection(filePath, rawcode) {
  if (!fs.existsSync(filePath)) return null;
  const txt = fs.readFileSync(filePath, 'utf8');
  const re = new RegExp(`^\\[${rawcode}\\][\\s\\S]*?(?=^\\[[A-Za-z0-9]{4}\\]\\r?$|$)`, 'm');
  const m = txt.match(re);
  return m ? m[0] : null;
}

function field(blk, key) {
  if (!blk) return '';
  const m = blk.match(new RegExp(`^${key}\\s*=\\s*(\\{[\\s\\S]*?\\}|\\[=\\[[\\s\\S]*?\\]=\\]|\\[\\[[\\s\\S]*?\\]\\]|"[^"]*"|[^\\r\\n]+)`, 'm'));
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

function cmdEnv() {
  console.log(JSON.stringify(env, null, 2));
}

function cmdHero(query) {
  if (!query) { console.error('Usage: cb-inspect hero <name|rawcode>'); process.exit(1); }
  const unitTxt = fs.readFileSync(path.join(env.repoRoot, 'table', 'unit.ini'), 'utf8');
  const abTxt = fs.readFileSync(path.join(env.repoRoot, 'table', 'ability.ini'), 'utf8');
  const jass = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8');
  const qLow = query.toLowerCase();
  const matches = [];
  for (const blk of unitTxt.split(/(?=^\[[A-Za-z0-9]{4}\]\r?$)/m)) {
    const id = (blk.match(/^\[([A-Za-z0-9]{4})\]/) || [])[1];
    if (!id) continue;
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
          const ab = readSection(path.join(env.repoRoot, 'table', 'ability.ini'), a);
          abils.push({ id: a, name: field(ab, 'Name').slice(0, 35), rng: field(ab, 'Rng').slice(0, 30), area: field(ab, 'Area').slice(0, 25) });
        }
      }
      matches.push({ id, name, tip, proper: prop, model: field(blk, 'file'), abilities: abils });
    }
  }
  const fns = [];
  const lines = jass.split(/\r?\n/);
  for (let i = 0; i < lines.length && fns.length < 30; i++) {
    const m = lines[i].match(/^function\s+(\w+)\s+takes/);
    if (m && m[1].toLowerCase().includes(qLow)) fns.push(`${m[1]}:${i + 1}`);
  }
  console.log(JSON.stringify({ heroes: matches.slice(0, 4), functions: fns }, null, 2));
}

function cmdAbility(id) {
  if (!id || id.length !== 4) { console.error('Usage: cb-inspect ability <4charRawcode>'); process.exit(1); }
  const ru = readSection(path.join(env.repoRoot, 'table', 'ability.ini'), id);
  const en = readSection(path.join(env.repoRoot, 'table', 'en', 'ability.ini'), id);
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
    ruUbertip: field(ru, 'Ubertip').slice(0, 300),
    enUbertip: field(en, 'Ubertip').slice(0, 300),
    jassRefs: refs
  }, null, 2));
}

function cmdMdx(files) {
  if (!files.length) { console.error('Usage: cb-inspect mdx <file.mdx> [...]'); process.exit(1); }
  const hasTex = t => {
    if (!t) return true;
    const rel = t.replace(/\\/g, '/');
    for (const d of env.modelDirs) if (fs.existsSync(path.join(d, rel))) return true;
    return false; // WC3 stock textures live in MPQs
  };
  for (const f of files) {
    let full = fs.existsSync(f) ? f : null;
    if (!full) {
      for (const d of env.modelDirs) {
        const cand = path.join(d, f.replace(/\\/g, '/'));
        if (fs.existsSync(cand)) { full = cand; break; }
      }
    }
    if (!full) { console.log(JSON.stringify({ file: f, found: false })); continue; }
    const buf = fs.readFileSync(full);
    const idx = buf.indexOf('TEXS');
    const local = [], externalOrMpq = [];
    if (idx >= 0) {
      const sz = buf.readUInt32LE(idx + 4);
      for (let i = 0; i < Math.floor(sz / 268); i++) {
        const off = idx + 8 + i * 268;
        if (buf.readUInt32LE(off) !== 0) continue;
        const name = buf.slice(off + 4, off + 264).toString('utf8').replace(/\0.*$/, '');
        if (!name) continue;
        if (hasTex(name)) local.push(name);
        else externalOrMpq.push(name);
      }
    }
    console.log(JSON.stringify({ file: f, found: true, path: full, size: buf.length, localTex: local, mpqOrMissingTex: externalOrMpq }));
  }
}

if (cmd === 'env') cmdEnv();
else if (cmd === 'hero') cmdHero(args[0]);
else if (cmd === 'ability') cmdAbility(args[0]);
else if (cmd === 'mdx') cmdMdx(args);
else {
  console.log('Usage: node cb-inspect.cjs <env|hero|ability|mdx> [args]');
  process.exit(1);
}
