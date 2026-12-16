#!/usr/bin/env node
/**
 * cb-combat-audit.cjs — Compact on-demand audit for hero damage/control/TS/reversals, HeroSkin mappings, and CBS_Qc* quickcasts.
 * Usage:
 *   node cb-combat-audit.cjs hero <Prefix>   # e.g. hero Iori_ or hero Guy_
 *   node cb-combat-audit.cjs skins [query]   # inspect HeroSkin mappings
 *   node cb-combat-audit.cjs qc [query]      # inspect CBS_Qc* quickcast lines
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require(path.join(__dirname, '..', '..', 'choice-battle-toolkit', 'scripts', '_env.cjs'));

function parseFunctions(lines) {
  const fns = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!cur) {
      const m = t.match(/^function\s+([A-Za-z0-9_]+)\s+takes\b/);
      if (m) cur = { name: m[1], start: i + 1, end: i + 1 };
    } else if (/^endfunction\b/.test(t)) {
      cur.end = i + 1;
      fns.push(cur);
      cur = null;
    }
  }
  return fns;
}

function runHeroAudit(lines, fns, prefix) {
  let re;
  try {
    re = new RegExp('^' + prefix, 'i');
  } catch (_) {
    console.error('Invalid prefix pattern:', prefix);
    process.exit(1);
  }
  const matched = fns.filter((f) => re.test(f.name));
  const summary = {
    prefix,
    functions: matched.length,
    myCustomDamage: [],
    rawUnitDamageTarget: [],
    setControlToUnit: [],
    mapPauseUnit: [],
    tseTimerStart: [],
    rawTimerStart: [],
    reversals: []
  };

  for (const fn of matched) {
    for (let ln = fn.start; ln <= fn.end; ln++) {
      const code = lines[ln - 1].replace(/\/\/.*$/, '');
      if (/\bmyCustomDamage(?:Timed|2|2_inc|2_dec|3_targ|3_user)?\s*\(/.test(code)) summary.myCustomDamage.push(`${fn.name}:${ln}`);
      if (/\bUnitDamageTarget\s*\(/.test(code)) summary.rawUnitDamageTarget.push(`${fn.name}:${ln}`);
      if (/\bSetControlToUnit\s*\(/.test(code)) summary.setControlToUnit.push(`${fn.name}:${ln}`);
      if (/\bMapPauseUnit\s*\(/.test(code)) summary.mapPauseUnit.push(`${fn.name}:${ln}`);
      if (/\bTSE_TimerStart(?:Owned)?\s*\(/.test(code)) summary.tseTimerStart.push(`${fn.name}:${ln}`);
      if (/\bTimerStart\s*\(/.test(code)) summary.rawTimerStart.push(`${fn.name}:${ln}`);
      if (/\b(?:ReverseIntercept|ReverseBegin|Bof_Rev)\s*\(/.test(code)) summary.reversals.push(`${fn.name}:${ln}`);
    }
  }

  for (const k of Object.keys(summary)) {
    if (Array.isArray(summary[k]) && summary[k].length > 25) {
      summary[k] = { count: summary[k].length, sample: summary[k].slice(0, 15) };
    }
  }
  console.log(JSON.stringify(summary, null, 2));
}

function runSkins(lines, fns, query) {
  const fn = fns.find((f) => f.name === 'HeroSkin');
  if (!fn) {
    console.error('HeroSkin function not found.');
    process.exit(1);
  }
  const q = (query || '').toLowerCase();
  const out = [];
  for (let ln = fn.start; ln <= fn.end; ln++) {
    const t = lines[ln - 1].trim();
    if (!t || t.startsWith('//')) continue;
    if (!q || t.toLowerCase().includes(q)) out.push(`${ln}: ${t}`);
  }
  console.log(`HeroSkin (${fn.start}..${fn.end}), ${out.length} match(es):`);
  for (const l of out.slice(0, 40)) console.log(l);
  if (out.length > 40) console.log(`... truncated ${out.length - 40} more`);
}

function runQc(lines, query) {
  const q = (query || '').toLowerCase();
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!/CBS_Qc/i.test(t) && (!q || !t.toLowerCase().includes(q))) continue;
    if (/CBS_Qc/i.test(t) && (!q || t.toLowerCase().includes(q))) {
      out.push(`${i + 1}: ${t}`);
    }
  }
  console.log(`CBS_Qc matches: ${out.length}`);
  for (const l of out.slice(0, 40)) console.log(l);
  if (out.length > 40) console.log(`... truncated ${out.length - 40} more`);
}

function main() {
  const args = process.argv.slice(2);
  const mode = (args[0] || '').toLowerCase();
  const arg = args.slice(1).join(' ');
  if (!['hero', 'skins', 'qc'].includes(mode) || (mode === 'hero' && !arg)) {
    console.error('Usage: node cb-combat-audit.cjs <hero <Prefix>|skins [query]|qc [query]>');
    process.exit(1);
  }
  const env = resolveEnv();
  const lines = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);
  if (mode === 'qc') {
    runQc(lines, arg);
    return;
  }
  const fns = parseFunctions(lines);
  if (mode === 'hero') runHeroAudit(lines, fns, arg);
  else runSkins(lines, fns, arg);
}

main();
