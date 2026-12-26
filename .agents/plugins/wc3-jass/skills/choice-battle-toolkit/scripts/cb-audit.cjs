'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const fullMode = process.argv.includes('--full');
const noPjass = process.argv.includes('--no-pjass');
const jassPath = path.join(env.repoRoot, 'map', 'war3map.j');

// 1. BOM & CRLF check
const rawBuf = fs.readFileSync(jassPath);
const hasBom = rawBuf[0] === 0xEF && rawBuf[1] === 0xBB && rawBuf[2] === 0xBF;
const text = rawBuf.toString('utf8');
const bareLf = (text.match(/(?<!\r)\n/g) || []).length;

// 2. pjass +shadow +filter
let pjassOk = null, pjassOut = '';
if (!noPjass) {
  if (!env.pjass || !env.commonJ || !env.blizzardJ) {
    pjassOk = false;
    pjassOut = 'Missing pjass/common.j/Blizzard.j (check cb-inspect env)';
  } else {
    const r = cp.spawnSync(env.pjass, ['+shadow', '+filter', env.commonJ, env.blizzardJ, jassPath], { encoding: 'utf8' });
    pjassOk = r.status === 0;
    pjassOut = ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).slice(-6).join('\n');
  }
}

// 3. Static JASS audit (diff-touched functions or full)
const lines = text.split(/\r?\n/);
const changedLines = new Set();
if (!fullMode) {
  try {
    const diff = cp.execSync(`git -c safe.directory="${env.repoRoot.replace(/\\/g, '/')}" diff -U0 -- map/war3map.j`, { cwd: env.repoRoot, encoding: 'utf8' });
    for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const s = parseInt(m[1], 10), c = m[2] ? parseInt(m[2], 10) : 1;
      for (let k = 0; k < Math.max(1, c); k++) changedLines.add(s + k);
    }
  } catch {}
}

const globals = new Set(), dupGlobals = [];
let inG = false;
for (let i = 0; i < lines.length; i++) {
  const l = lines[i].trim();
  if (l === 'globals') { inG = true; continue; }
  if (l === 'endglobals') break;
  if (!inG || !l || l.startsWith('//')) continue;
  const m = l.match(/^(?:constant\s+)?\w+(?:\s+array)?\s+(\w+)/);
  if (m) { if (globals.has(m[1])) dupGlobals.push(m[1]); globals.add(m[1]); }
}

const handleTypes = new Set(['unit', 'group', 'location', 'timer', 'effect', 'trigger', 'boolexpr', 'force', 'rect', 'image', 'lightning', 'texttag', 'sound', 'framehandle', 'ability']);
const dangerLP = /\b(?:CreateUnit|CreateUnitAtLoc|RemoveUnit|KillUnit|SetUnitX|SetUnitY|SetUnitPosition|CreateTimer|DestroyTimer|TimerStart|CreateGroup|DestroyGroup|GetUnitLoc|GetSpellTargetLoc|CreateTrigger|DestroyTrigger|TriggerExecute|GetRandomInt|GetRandomReal)\b|\b(?:Location|AddSpecialEffect|AddSpecialEffectTarget)\s*\(/;

const issues = [];
let fn = null, touchedCount = 0;
for (let i = 0; i < lines.length; i++) {
  const l = lines[i].trim();
  const fm = l.match(/^function\s+(\w+)\s+takes\s+(.*?)\s+returns/);
  if (fm) { fn = { name: fm[1], start: i + 1, touched: fullMode, locals: [], body: [], inLP: 0, depth: 0 }; continue; }
  if (!fn) continue;
  if (changedLines.has(i + 1)) fn.touched = true;
  if (l === 'endfunction') {
    if (fn.touched) {
      touchedCount++;
      const bodyTxt = fn.body.join('\n');
      for (const loc of fn.locals) {
        if (globals.has(loc.name)) issues.push({ fn: fn.name, kind: 'SHADOW', var: loc.name, line: loc.line });
        if (!fullMode && !loc.arr && !loc.init) issues.push({ fn: fn.name, kind: 'UNINIT_LOCAL', var: loc.name, line: loc.line });
        if (!loc.arr && handleTypes.has(loc.type) && !new RegExp(`set\\s+${loc.name}\\s*=\\s*null\\b`).test(bodyTxt)) {
          if (!fullMode) issues.push({ fn: fn.name, kind: 'HANDLE_NOT_NULLED', var: loc.name, line: loc.line });
        } else if (!fullMode && !loc.arr && handleTypes.has(loc.type)) {
          // Check early returns where handle local was assigned (non-null) and not nulled before return.
          const assignRe = new RegExp(`^set\\s+${loc.name}\\s*=\\s*(?!null\\b)`);
          const nullRe = new RegExp(`^set\\s+${loc.name}\\s*=\\s*null\\b`);
          let dirty = !!(loc.init && !/^\s*=\s*null\b/.test(loc.init));
          let depth = 0;
          for (let j = 0; j < fn.body.length; j++) {
            const bl = fn.body[j];
            if (/^(?:if|loop)\b/.test(bl)) depth++;
            else if (/^(?:endif|endloop)\b/.test(bl)) depth = Math.max(0, depth - 1);
            if (assignRe.test(bl)) dirty = true;
            else if (nullRe.test(bl)) dirty = false;
            else if (/^return\b/.test(bl) && dirty && depth > 0 && !new RegExp(`^return\\s+${loc.name}\\b`).test(bl)) {
              issues.push({ fn: fn.name, kind: 'EARLY_RETURN_NOT_NULLED', var: loc.name, line: loc.line });
              break;
            }
          }
        }
      }
    }
    fn = null;
    continue;
  }
  if (!l || l.startsWith('//')) continue;
  const lm = fn.body.length === 0 && l.match(/^local\s+(\w+)(\s+array)?\s+(\w+)(\s*=\s*.*)?$/);
  if (lm) { fn.locals.push({ type: lm[1], arr: !!lm[2], name: lm[3], init: lm[4] || '', line: i + 1 }); continue; }
  if (/^local\s+/.test(l) && fn.touched) issues.push({ fn: fn.name, kind: 'LATE_LOCAL', line: i + 1 });
  fn.body.push(l);
  if (/^if\b/.test(l)) { fn.depth++; if (/\bGetLocalPlayer\s*\(/.test(l) && !fn.inLP) fn.inLP = fn.depth; }
  else if (/^else\b/.test(l)) { if (fn.inLP === fn.depth) fn.inLP = 0; }
  else if (/^endif\b/.test(l)) { if (fn.inLP === fn.depth) fn.inLP = 0; fn.depth = Math.max(0, fn.depth - 1); }
  if (fn.inLP > 0 && fn.touched && dangerLP.test(l)) {
    issues.push({ fn: fn.name, kind: 'LOCAL_PLAYER_DESYNC', line: i + 1, code: l.slice(0, 70) });
  }
}

console.log(JSON.stringify({
  mode: fullMode ? 'full' : 'diff',
  bom: hasBom,
  bareLf,
  pjassOk,
  pjassOut,
  dupGlobals: dupGlobals.length,
  auditedFunctions: touchedCount,
  issuesCount: issues.length,
  issues: issues.slice(0, 30)
}, null, 2));

if (pjassOk === false || bareLf > 0 || !hasBom || dupGlobals.length > 0) process.exit(1);
