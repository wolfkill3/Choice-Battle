'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const uTxt = fs.readFileSync(path.join(env.repoRoot, 'table', 'unit.ini'), 'utf8');
const aTxt = fs.readFileSync(path.join(env.repoRoot, 'table', 'ability.ini'), 'utf8');

function extractLevels(sec) {
  const ubStart = sec.indexOf('\nUbertip =');
  if (ubStart < 0) return [];
  const rest = sec.slice(ubStart);
  // Stop at next top-level field or comment
  const endIdx = rest.slice(1).search(/\r?\n(?:-- |[A-Za-z_]+\s*=)/);
  const block = endIdx >= 0 ? rest.slice(0, endIdx + 1) : rest;
  const levels = [];
  const re = /\[=\[([\s\S]*?)\]=\]|\[\[([\s\S]*?)\]\]|"((?:\\.|[^"])*)"/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    levels.push(m[1] ?? m[2] ?? m[3] ?? '');
  }
  return levels;
}

const abMap = new Map();
for (const sec of aTxt.split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
  const m = sec.match(/^\[([A-Za-z0-9]{4})\]/);
  if (!m) continue;
  const id = m[1];
  const g = k => (sec.match(new RegExp('^' + k + '\\s*=\\s*(.+)$', 'm')) || ['', ''])[1].trim();
  abMap.set(id, {
    id,
    parent: g('_parent').replace(/"/g, ''),
    name: g('Name').replace(/"/g, ''),
    hot: g('Hotkey').replace(/"/g, ''),
    rng: g('Rng'),
    area: g('Area'),
    dataB: g('DataB'),
    levels: extractLevels(sec)
  });
}

// Collect all hero abilities
const heroAbs = new Map();
for (const sec of uTxt.split(/(?=^\[[A-Za-z0-9]{4}\]\r?\n)/m)) {
  const m = sec.match(/^\[([A-Z][A-Za-z0-9]{3})\]/);
  if (!m) continue;
  const lists = [...sec.matchAll(/^(?:heroAbilList|abilList)\s*=\s*"([^"]+)"/gm)].map(x => x[1]).join(',');
  for (const aid of lists.split(',').map(s => s.trim()).filter(Boolean)) {
    if (abMap.has(aid) && !heroAbs.has(aid)) heroAbs.set(aid, abMap.get(aid));
  }
}

const clean = s => '\n' + s
  .replace(/\r/g, '')
  .replace(/\|n/gi, '\n')
  .replace(/\|r/gi, '')
  .replace(/\|c[0-9a-fA-F]{8}/g, '')
  .replace(/\n[•\-] /g, '\n');

function parseNumAfter(rest, rank) {
  // Handle backslash-separated per-level values (e.g. 800\1000\1200\1400\1600)
  const parts = rest.split('\\');
  if (parts.length > 1) {
    const pick = parts[Math.min(rank, parts.length - 1)].trim();
    const pm = pick.match(/^(?:до\s+|up to\s+)?(\d+)(?:\s*[-–—]\s*(\d+))?/i);
    if (pm) return pm[2] ? Number(pm[2]) : Number(pm[1]);
  }
  const m = rest.match(/^(?:до\s+|up to\s+)?(\d+)(?:\s*[-–—]\s*(\d+))?/i);
  if (!m) return 0;
  return m[2] ? Number(m[2]) : Number(m[1]);
}

const CAST_RE = /^(?:Дальность(?:\s+(?:снаряда|полёта|полета|рывка|скачка|прыжка|телепортации|применения|каста|использования|перелёта|перелета|вперед|вперёд))?|Максимальная дальность(?:\s+прыжка)?|Длина\s+(?:полёта|полета|линии|волны)|Дистанция(?:\s+(?:полёта|полета))?|Рывок|Range|Max range|Cast range|Spell range|Projectile range|Travel distance|Travel range|Dash distance|Dash range|Beam length|Wave length|Blink range|Jump range|Teleport range|Leap range|Pull range|Grab range)\s*:\s*(.+)$/i;
const AREA_RE = /^(?:AoE(?:\s+(?:взрыва|of explosion|полета шаров|полёта шаров))?|АоЕ|AOE\(столб\)|Area of effect|Damage radius|Blast radius|Explosion radius|Explosion AoE|Радиус(?:\s+(?:поражения|урона|действия|притяжения|взрыва))?|Область(?:\s+(?:действия|поражения|воздействия|взрыва)|\(урон\)|\(взрыва\)|\(урона\/удержания\))?|Radius|Area)\s*:\s*(.+)$/i;

function findCast(ct, rank) {
  for (const ln of ct.split('\n')) {
    const m = ln.trim().match(CAST_RE);
    if (m) {
      const v = parseNumAfter(m[1].trim(), rank);
      if (v > 0 && v <= 6500) return v;
    }
  }
  return 0;
}

function findArea(ct, rank) {
  for (const ln of ct.split('\n')) {
    const m = ln.trim().match(AREA_RE);
    if (m) {
      const v = parseNumAfter(m[1].trim(), rank);
      if (v > 0 && v <= 6500) return v;
    }
  }
  const dm = ct.match(/\n(?:Диаметр|Diameter)\s*:\s*(\d+)(?:\s*[-–—]\s*(\d+))?/i);
  if (dm) {
    const d = dm[2] ? Number(dm[2]) : Number(dm[1]);
    if (d > 0 && d / 2 <= 6500) return Math.round(d / 2);
  }
  return 0;
}

const baseLines = [];
const lvLines = [];
let count = 0;

for (const [aid, ab] of heroAbs) {
  if (!ab.hot || ab.parent === 'AInv' || !ab.levels.length) continue;
  const rngNum = Number((ab.rng.match(/(\d+(?:\.\d+)?)/) || ['', '0'])[1]);
  const isNoTarget = ab.parent === 'ANcl' && (ab.dataB === '' || /^\{?0/.test(ab.dataB));

  const perLv = ab.levels.map((txt, idx) => {
    const ct = clean(txt);
    return { r: findCast(ct, idx), a: findArea(ct, idx) };
  });
  const r0 = perLv[0].r, a0 = perLv[0].a;
  const anyVal = perLv.some(x => x.r > 0 || x.a > 0);
  if (!anyVal) continue;

  const along = !isNoTarget && rngNum > 6500 && r0 >= 1000 && a0 > 0;
  const flags = (along ? 1 : 0) + (isNoTarget && a0 > 0 ? 2 : 0);
  baseLines.push(`call CBS_RngSet('${aid}',${r0}.,${a0}.,${flags})`);
  count++;

  const varies = perLv.some(x => x.r !== r0 || x.a !== a0);
  if (varies) {
    for (let i = 0; i < perLv.length; i++) {
      if (perLv[i].r !== r0 || perLv[i].a !== a0) {
        lvLines.push(`call CBS_RngLv('${aid}',${i},${perLv[i].r}.,${perLv[i].a}.)`);
      }
    }
  }
}

const jassLines = [
  '//CBS_RANGE_DB_BEGIN',
  'function CBS_RngSet takes integer id,real r,real a,integer fl returns nothing',
  'if r>0. then',
  'call SaveReal(CBS_RangeHT,id,0,r)',
  'endif',
  'if a>0. then',
  'call SaveReal(CBS_RangeHT,id,1,a)',
  'endif',
  'if fl>0 then',
  'call SaveInteger(CBS_RangeHT,id,2,fl)',
  'endif',
  'endfunction',
  'function CBS_RngLv takes integer id,integer lv,real r,real a returns nothing',
  'if r>0. then',
  'call SaveReal(CBS_RangeHT,id,10+lv,r)',
  'endif',
  'if a>0. then',
  'call SaveReal(CBS_RangeHT,id,20+lv,a)',
  'endif',
  'endfunction',
  'function CBS_RangeDbInit2 takes nothing returns nothing',
  ...baseLines.slice(Math.ceil(baseLines.length / 2)),
  ...lvLines,
  'endfunction',
  'function CBS_RangeDbInit takes nothing returns nothing',
  ...baseLines.slice(0, Math.ceil(baseLines.length / 2)),
  'call ExecuteFunc("CBS_RangeDbInit2")',
  'endfunction',
  '//CBS_RANGE_DB_END'
];

const block = jassLines.join('\r\n');
const apply = process.argv.includes('--apply');

if (!apply) {
  console.log(`Parsed ${count} hero abilities (+${lvLines.length} level overrides). Use --apply to update map/war3map.j.`);
  process.exit(0);
}

const jPath = path.join(env.repoRoot, 'map', 'war3map.j');
let jTxt = fs.readFileSync(jPath, 'utf8');
const beginMarker = '//CBS_RANGE_DB_BEGIN';
const endMarker = '//CBS_RANGE_DB_END';
const bIdx = jTxt.indexOf(beginMarker);
const eIdx = jTxt.indexOf(endMarker);
if (bIdx < 0 || eIdx < 0) {
  console.error('Markers //CBS_RANGE_DB_BEGIN .. //CBS_RANGE_DB_END not found in map/war3map.j');
  process.exit(1);
}
jTxt = jTxt.slice(0, bIdx) + block + jTxt.slice(eIdx + endMarker.length);
fs.writeFileSync(jPath, jTxt, 'utf8');
console.log(`Updated map/war3map.j CBS_RangeDB: ${count} abilities, ${lvLines.length} level overrides.`);
