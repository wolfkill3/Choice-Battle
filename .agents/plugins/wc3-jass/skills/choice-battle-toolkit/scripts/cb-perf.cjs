'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const lines = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);

const fastCbs = new Map();
const ultraFast = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/(?:TSE_)?TimerStart\w*\s*\([^,]+,\s*([0-9.]+)\s*,\s*true\s*,\s*function\s+(\w+)/);
  if (!m) continue;
  const p = parseFloat(m[1]), cb = m[2];
  if (p <= 0.05) fastCbs.set(cb, Math.min(fastCbs.get(cb) || 9, p));
  if (p > 0 && p < 0.02) ultraFast.push({ line: i + 1, period: p, cb });
}

let cur = '', start = 0, body = [];
const topCreateUnit = [], topFx = [], topEnum = [];
const flush = () => {
  if (!cur || !fastCbs.has(cur)) return;
  const txt = body.join('\n');
  const p = fastCbs.get(cur);
  const cu = (txt.match(/\bCreateUnit\w*\s*\(/g) || []).length;
  const fx = (txt.match(/\bAddSpecialEffect\w*\s*\(/g) || []).length;
  const en = (txt.match(/\bGroupEnumUnits\w*\s*\(/g) || []).length;
  if (cu >= 5) topCreateUnit.push({ fn: cur, line: start, period: p, createUnit: cu });
  if (fx >= 8) topFx.push({ fn: cur, line: start, period: p, addFx: fx });
  if (en >= 3) topEnum.push({ fn: cur, line: start, period: p, groupEnum: en });
};

for (let i = 0; i < lines.length; i++) {
  const l = lines[i].trim();
  const fm = l.match(/^function\s+(\w+)\s+takes/);
  if (fm) { flush(); cur = fm[1]; start = i + 1; body = []; continue; }
  if (l === 'endfunction') { flush(); cur = ''; continue; }
  if (cur) body.push(l);
}

const top = (arr, k) => arr.sort((a, b) => b[k] - a[k]).slice(0, 10);
console.log(JSON.stringify({
  periodicTimersUnder50ms: fastCbs.size,
  ultraFastTimersUnder20ms: ultraFast.slice(0, 15),
  hotCreateUnit: top(topCreateUnit, 'createUnit'),
  hotAddFx: top(topFx, 'addFx'),
  hotGroupEnum: top(topEnum, 'groupEnum')
}, null, 2));
