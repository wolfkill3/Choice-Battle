'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const cmd = process.argv[2] || 'audit';

function loadSections(p) {
  const m = new Map();
  if (!fs.existsSync(p)) return m;
  for (const blk of fs.readFileSync(p, 'utf8').split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
    const id = (blk.match(/^\[([A-Za-z0-9]{4})\]/) || [])[1];
    if (id) m.set(id, blk);
  }
  return m;
}

if (cmd === 'sync') {
  const g = cp.spawnSync('node', [path.join(env.repoRoot, 'tools', 'lang', 'gen.js'), env.repoRoot], { cwd: env.repoRoot, stdio: 'inherit' });
  if (g.status !== 0) process.exit(g.status || 1);
  if (env.pjass && env.commonJ && env.blizzardJ) {
    const p = cp.spawnSync(env.pjass, ['+shadow', '+filter', env.commonJ, env.blizzardJ, path.join(env.repoRoot, 'map', 'war3map.j')], { cwd: env.repoRoot, stdio: 'inherit' });
    process.exit(p.status || 0);
  }
  process.exit(0);
}

if (cmd === 'audit') {
  const cyrillic = {};
  for (const f of ['ability.ini', 'item.ini', 'unit.ini', 'buff.ini', 'war3mapskin.txt']) {
    const p = path.join(env.repoRoot, 'table', 'en', f);
    if (!fs.existsSync(p)) continue;
    cyrillic[f] = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(l => /[А-Яа-яЁё]/.test(l) && !l.trim().startsWith('--')).length;
  }
  const units = loadSections(path.join(env.repoRoot, 'table', 'unit.ini'));
  const ruAb = loadSections(path.join(env.repoRoot, 'table', 'ability.ini'));
  const enAb = loadSections(path.join(env.repoRoot, 'table', 'en', 'ability.ini'));
  const heroAbs = new Set();
  for (const [, blk] of units) {
    if (!/^Primary\s*=\s*"(STR|AGI|INT)"/m.test(blk)) continue;
    for (const k of ['heroAbilList', 'abilList']) {
      const m = blk.match(new RegExp(`^${k}\\s*=\\s*"([^"]+)"`, 'm'));
      if (!m) continue;
      for (const a of m[1].split(',').map(s => s.trim()).filter(s => s.length === 4)) {
        if (!/^(AInv|Wome|TSkr|AT\d\d|Aloc|Arav)$/.test(a)) heroAbs.add(a);
      }
    }
  }
  const getU = b => (b && b.match(/^Ubertip\s*=[\s\S]*?(?=^\r?\n?[A-Za-z_]\w*\s*=|$)/m) || [''])[0];
  const firstStr = u => {
    const m = u.match(/\[=\[([\s\S]*?)\]=\]|\[\[([\s\S]*?)\]\]|"((?:[^"\\]|\\.)*)"/);
    return m ? (m[1] || m[2] || m[3] || '') : '';
  };
  const nums = s => [...new Set((s.replace(/\|c[0-9a-fA-F]{8}|\|r/g, '').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => n >= 50 && n <= 6500))].sort((a, b) => a - b);

  const missingEn = [], missingEnUbertip = [], numDiff = [];
  for (const id of [...heroAbs].sort()) {
    const rb = ruAb.get(id), eb = enAb.get(id);
    if (!rb) continue;
    const ruU = getU(rb);
    if (!ruU) continue;
    if (!eb) { missingEn.push(id); continue; }
    const enU = getU(eb);
    if (!enU) { missingEnUbertip.push(id); continue; }
    const rn = nums(firstStr(ruU)), en = nums(firstStr(enU));
    if (rn.join(',') !== en.join(',')) numDiff.push({ id, ru: rn, en });
  }
  console.log(JSON.stringify({
    cyrillic,
    heroAbilities: heroAbs.size,
    missingEn,
    missingEnUbertip,
    numDiff
  }, null, 2));
  process.exit(0);
}

console.error('Usage: node cb-translate.cjs <audit|sync>');
process.exit(1);
