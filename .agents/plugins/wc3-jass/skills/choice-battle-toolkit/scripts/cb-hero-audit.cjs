'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const hero = process.argv[2];
if (!hero) {
  console.log('Usage: node cb-hero-audit.cjs <HeroName>');
  process.exit(1);
}

const jassLines = fs.readFileSync(path.join(env.repoRoot, 'map', 'war3map.j'), 'utf8').split(/\r?\n/);
const handleTypes = new Set(['unit', 'group', 'location', 'timer', 'effect', 'trigger', 'boolexpr', 'force', 'rect', 'image', 'lightning', 'texttag', 'sound', 'framehandle', 'ability']);
const fnRe = new RegExp(hero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

let fn = null, fnCount = 0;
const codeIssues = [], mdxSet = new Set();
for (let i = 0; i < jassLines.length; i++) {
  const l = jassLines[i].trim();
  const fm = l.match(/^function\s+(\w+)\s+takes/);
  if (fm) { fn = fnRe.test(fm[1]) ? { name: fm[1], start: i + 1, locals: [], body: [] } : null; continue; }
  if (!fn) continue;
  if (l === 'endfunction') {
    fnCount++;
    const txt = fn.body.join('\n');
    for (const m of txt.matchAll(/"([^"]+\.md[xl])"/gi)) mdxSet.add(m[1].replace(/\\\\/g, '\\'));
    for (const loc of fn.locals) {
      if (!loc.arr && handleTypes.has(loc.type) && !new RegExp(`set\\s+${loc.name}\\s*=\\s*null\\b`).test(txt) && !new RegExp(`return\\s+${loc.name}\\b`).test(txt) && !new RegExp(`exitwhen\\s+${loc.name}\\s*==\\s*null\\b`).test(txt)) {
        codeIssues.push({ fn: fn.name, line: loc.line, kind: 'HANDLE_NOT_NULLED', v: loc.name });
      }
    }
    if (/\bCreateGroup\s*\(/.test(txt) && !/\bDestroyGroup\s*\(/.test(txt) && !/\bSave(Group|Agent)Handle\b/.test(txt) && !/\breturn\b/.test(txt))
      codeIssues.push({ fn: fn.name, line: fn.start, kind: 'GROUP_NOT_DESTROYED' });
    if (/\b(Location|GetUnitLoc|GetSpellTargetLoc|PolarProjectionBJ)\s*\(/.test(txt) && !/\bRemoveLocation\s*\(/.test(txt))
      codeIssues.push({ fn: fn.name, line: fn.start, kind: 'LOC_NOT_REMOVED' });
    fn = null;
    continue;
  }
  if (!l || l.startsWith('//')) continue;
  const lm = fn.body.length === 0 && l.match(/^local\s+(\w+)(\s+array)?\s+(\w+)(\s*=\s*.*)?$/);
  if (lm) fn.locals.push({ type: lm[1], arr: !!lm[2], name: lm[3], line: i + 1 });
  else fn.body.push(l);
}

const missingMdx = [];
for (const m of mdxSet) {
  const rel = m.replace(/^war3mapImported\\/i, '').replace(/\\/g, '/');
  const alt = rel.replace(/\.mdl$/i, '.mdx');
  const found = env.modelDirs.some(d => fs.existsSync(path.join(d, rel)) || fs.existsSync(path.join(d, alt)));
  if (!found && !/^Abilities\\|^Objects\\|^Units\\/i.test(m)) missingMdx.push(m);
}

const tipRaw = cp.spawnSync('node', [path.join(__dirname, 'cb-tooltips.cjs'), hero], { cwd: env.repoRoot, encoding: 'utf8' });
let tooltips = null;
try { tooltips = JSON.parse(tipRaw.stdout); } catch { tooltips = tipRaw.stdout; }

console.log(JSON.stringify({
  hero,
  functionsAudited: fnCount,
  codeIssuesCount: codeIssues.length,
  codeIssues: codeIssues.slice(0, 20),
  mdxUsed: mdxSet.size,
  mdxNotInLocalPacks: missingMdx.slice(0, 15),
  tooltips
}, null, 2));
