'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const query = process.argv[2];
if (!query) {
  console.log('Usage: node cb-balance.cjs <heroName|4charUnitId>');
  process.exit(1);
}

function loadSections(p) {
  const m = new Map();
  if (!fs.existsSync(p)) return m;
  for (const b of fs.readFileSync(p, 'utf8').split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
    const id = (b.match(/^\[([A-Za-z0-9]{4})\]/) || [])[1];
    if (id) m.set(id, b);
  }
  return m;
}

const field = (b, k) => {
  const m = b && b.match(new RegExp(`^${k}\\s*=\\s*(\\{[\\s\\S]*?\\}|"[^"]*"|[^\\r\\n]+)`, 'm'));
  return m ? m[1].replace(/\s+/g, ' ').replace(/^"|"$/g, '').trim() : '-';
};

const units = loadSections(path.join(env.repoRoot, 'table', 'unit.ini'));
const abils = loadSections(path.join(env.repoRoot, 'table', 'ability.ini'));
const qLow = query.toLowerCase();

const out = [];
for (const [uid, blk] of units) {
  if (!/^Primary\s*=\s*"(STR|AGI|INT)"/m.test(blk) && uid.toLowerCase() !== qLow) continue;
  const name = field(blk, 'Name');
  const tip = field(blk, 'Tip');
  const prop = field(blk, 'Propernames');
  if (uid.toLowerCase() !== qLow && !name.toLowerCase().includes(qLow) && !tip.toLowerCase().includes(qLow) && !prop.toLowerCase().includes(qLow)) continue;
  const rows = [];
  for (const k of ['heroAbilList', 'abilList']) {
    const raw = field(blk, k);
    if (raw === '-') continue;
    for (const a of raw.split(',').map(s => s.trim()).filter(s => s.length === 4)) {
      if (/^(AInv|Wome|TSkr|AT\d\d|Aloc|Arav)$/.test(a)) continue;
      const ab = abils.get(a);
      if (!ab) continue;
      const u = (ab.match(/^Ubertip\s*=[\s\S]*?(?=^\r?\n?[A-Za-z_]\w*\s*=|$)/m) || [''])[0];
      const dmg = [...new Set((u.replace(/\|c[0-9a-fA-F]{8}|\|r/g, '').match(/\d+(?:\.\d+)?\s*\*\s*(?:STR|AGI|INT)/gi) || []))].join(', ');
      rows.push({
        id: a,
        key: field(ab, 'Hotkey'),
        name: field(ab, 'Name').slice(0, 28),
        cost: field(ab, 'Cost'),
        cool: field(ab, 'Cool'),
        rng: field(ab, 'Rng'),
        area: field(ab, 'Area'),
        scaling: dmg || '-'
      });
    }
  }
  out.push({
    unit: uid,
    name: `${name} (${prop})`,
    primary: field(blk, 'Primary'),
    stats: `STR ${field(blk, 'STR')}+${field(blk, 'STRplus')} | AGI ${field(blk, 'AGI')}+${field(blk, 'AGIplus')} | INT ${field(blk, 'INT')}+${field(blk, 'INTplus')}`,
    baseHP: field(blk, 'HP'),
    armor: field(blk, 'def'),
    dmg: field(blk, 'dmgplus1'),
    abilities: rows
  });
}

console.log(JSON.stringify(out.slice(0, 4), null, 2));
