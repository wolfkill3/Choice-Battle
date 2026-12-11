'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const [cmd, ...args] = process.argv.slice(2);

function walkMdx(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkMdx(full, base, out);
    else if (/\.mdx$/i.test(ent.name) && !/_portrait\.mdx$/i.test(ent.name)) {
      const rel = path.relative(base, full).replace(/\//g, '\\');
      out.push({ rel, full, pack: path.basename(base), size: fs.statSync(full).size });
    }
  }
  return out;
}

function collectAllMdx() {
  const all = [];
  for (const d of env.modelDirs) walkMdx(d, d, all);
  return all;
}

function loadJassLower() {
  return fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').toLowerCase();
}

if (cmd === 'search') {
  if (!args.length) { console.log('Usage: node cb-vfx.cjs search <keyword1> [keyword2 ...]'); process.exit(1); }
  const kws = args.map(s => s.toLowerCase());
  const jass = loadJassLower();
  const hits = collectAllMdx()
    .filter(m => kws.some(k => m.rel.toLowerCase().includes(k)))
    .map(m => {
      const base = path.basename(m.rel, path.extname(m.rel)).toLowerCase();
      return { path: m.rel, pack: m.pack, kb: Math.round(m.size / 1024), usedInMap: jass.includes(base) };
    });
  console.log(JSON.stringify({ totalMatches: hits.length, sample: hits.slice(0, 40) }, null, 2));
  process.exit(0);
}

if (cmd === 'unused') {
  const kw = (args[0] || '').toLowerCase();
  const jass = loadJassLower();
  const unused = [];
  for (const m of collectAllMdx()) {
    if (kw && !m.rel.toLowerCase().includes(kw)) continue;
    const base = path.basename(m.rel, path.extname(m.rel)).toLowerCase();
    if (!jass.includes(base)) unused.push({ path: m.rel, pack: m.pack, kb: Math.round(m.size / 1024) });
  }
  console.log(JSON.stringify({ totalUnused: unused.length, sample: unused.slice(0, 40) }, null, 2));
  process.exit(0);
}

if (cmd === 'hero') {
  const name = args[0];
  if (!name) { console.log('Usage: node cb-vfx.cjs hero <HeroName>'); process.exit(1); }
  const lines = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);
  const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  let cur = null;
  const byFn = {};
  for (const raw of lines) {
    const fm = raw.match(/^function\s+(\w+)\s+takes/);
    if (fm) { cur = re.test(fm[1]) ? fm[1] : null; continue; }
    if (raw.trim() === 'endfunction') { cur = null; continue; }
    if (!cur) continue;
    for (const m of raw.matchAll(/"([^"]+\.md[xl])"/gi)) {
      if (!byFn[cur]) byFn[cur] = [];
      const p = m[1].replace(/\\\\/g, '\\');
      if (!byFn[cur].includes(p)) byFn[cur].push(p);
    }
  }
  console.log(JSON.stringify({ hero: name, functionsWithVfx: Object.keys(byFn).length, vfx: byFn }, null, 2));
  process.exit(0);
}

console.log('Usage: node cb-vfx.cjs <search keywords... | unused [keyword] | hero HeroName>');
process.exit(1);
