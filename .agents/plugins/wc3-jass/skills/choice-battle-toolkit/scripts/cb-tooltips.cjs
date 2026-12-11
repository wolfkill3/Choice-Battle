'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const query = process.argv[2] || '';
const allMode = query === '--all';

if (!query) {
  console.log('Usage: node cb-tooltips.cjs <heroName|4charAbilId|--all>');
  process.exit(1);
}

function loadSections(p) {
  const m = new Map();
  if (!fs.existsSync(p)) return m;
  for (const blk of fs.readFileSync(p, 'utf8').split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
    const id = (blk.match(/^\[([A-Za-z0-9]{4})\]/) || [])[1];
    if (id) m.set(id, blk);
  }
  return m;
}

const units = loadSections(path.join(env.repoRoot, 'table', 'unit.ini'));
const ruMap = loadSections(path.join(env.repoRoot, 'table', 'ability.ini'));
const enMap = loadSections(path.join(env.repoRoot, 'table', 'en', 'ability.ini'));

const parseNums = (blk, key) => {
  const m = blk && blk.match(new RegExp(`^${key}\\s*=\\s*(\\{[\\s\\S]*?\\}|[0-9.]+)`, 'm'));
  if (!m) return [];
  return m[1].startsWith('{') ? [...m[1].matchAll(/[0-9]+(?:\.[0-9]+)?/g)].map(x => parseFloat(x[0])) : [parseFloat(m[1])];
};
const uberOf = blk => {
  if (!blk) return '';
  const m = blk.match(/^Ubertip\s*=[\s\S]*?(?=^\r?\n?[A-Za-z_]\w*\s*=|$)/m);
  return m ? m[0] : '';
};

const targetIds = new Set();
const qLow = query.toLowerCase();
if (!allMode && query.length === 4 && ruMap.has(query)) {
  targetIds.add(query);
} else {
  for (const [uid, blk] of units) {
    if (!/^Primary\s*=\s*"(STR|AGI|INT)"/m.test(blk)) continue;
    const name = (blk.match(/^Name\s*=\s*"([^"]+)"/m) || ['', uid])[1];
    const tip = (blk.match(/^Tip\s*=\s*"([^"]+)"/m) || ['', ''])[1];
    if (!allMode && !name.toLowerCase().includes(qLow) && !tip.toLowerCase().includes(qLow) && uid.toLowerCase() !== qLow) continue;
    for (const k of ['heroAbilList', 'abilList']) {
      const m = blk.match(new RegExp(`^${k}\\s*=\\s*"([^"]+)"`, 'm'));
      if (!m) continue;
      for (const a of m[1].split(',').map(s => s.trim()).filter(s => s.length === 4)) {
        if (!/^(AInv|Wome|TSkr|AT\d\d|Aloc|Arav)$/.test(a)) targetIds.add(a);
      }
    }
  }
}

const findings = [];
for (const id of [...targetIds].sort()) {
  const rb = ruMap.get(id), eb = enMap.get(id);
  if (!rb) continue;
  const ruU = uberOf(rb), enU = uberOf(eb);
  if (!ruU) continue;
  const parent = (rb.match(/^_parent\s*=\s*"([^"]+)"/m) || ['', ''])[1];
  const dataB = parseNums(rb, 'DataB');
  const isInstant = parent === 'ANcl' && dataB.length && Math.max(...dataB) === 0;
  const cool = Math.max(0, ...parseNums(rb, 'Cool'));
  const rng = Math.max(0, ...parseNums(rb, 'Rng'));
  const area = Math.max(0, ...parseNums(rb, 'Area'));
  const notes = [];
  if (!eb) notes.push('NO_EN_SECTION');
  if (cool > 0 && !/перезарядк|cooldown/i.test(ruU)) notes.push(`NO_CD_RU(${cool})`);
  if (enU && cool > 0 && !/cooldown/i.test(enU)) notes.push(`NO_CD_EN(${cool})`);
  if (rng > 0 && rng <= 6500 && !isInstant && !/дальност|дистанц|range|рывок|скачк/i.test(ruU)) notes.push(`NO_RNG_RU(${rng})`);
  if (area >= 50 && area <= 6500 && !/aoe|аое|радиус|област|area|radius/i.test(ruU)) notes.push(`NO_AREA_RU(${area})`);
  const plainStatRu = (ruU.match(/(?<!\|c[0-9a-fA-F]{8})\b(STR|AGI|INT)\b/g) || []).length;
  if (plainStatRu) notes.push(`UNCOLORED_STAT_RU(${plainStatRu})`);
  if (enU && /[А-Яа-яЁё]/.test(enU)) notes.push('CYRILLIC_IN_EN');
  if (notes.length) findings.push({ id, notes });
}

console.log(JSON.stringify({ checked: targetIds.size, issues: findings.length, findings: findings.slice(0, 40) }, null, 2));
