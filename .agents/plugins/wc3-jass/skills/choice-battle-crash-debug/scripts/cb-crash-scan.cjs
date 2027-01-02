#!/usr/bin/env node
/**
 * cb-crash-scan.cjs — Static scan of war3map.j and WC3 Errors/*.txt crash log analyzer.
 * Usage:
 *   node cb-crash-scan.cjs                 # scan git diff-touched functions in map/war3map.j
 *   node cb-crash-scan.cjs --fn <Name>     # scan a specific JASS function
 *   node cb-crash-scan.cjs --full          # scan all functions in map/war3map.j
 *   node cb-crash-scan.cjs --errors [N]    # group Choice Battle + UjAPI 343 logs in WC3 Errors/
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { resolveEnv } = require(path.join(__dirname, '..', '..', 'choice-battle-toolkit', 'scripts', '_env.cjs'));

const MAX_ISSUES = 50;

const KNOWN_343_SIGNATURES = {
  'ACCESS_VIOLATION Game.dll+0x2EA87': 'Freed/invalid CAbility or agent pointer via UjAPI hook (e.g. BlzUnitHide/DisableAbility underflow before UnitRemoveAbility -> use SafeRemoveUnitAbility).',
  'ACCESS_VIOLATION Storm.dll+0x1A2A3': 'MPQ/.mix read crash inside Storm.dll (often external UjAPI\\Patches\\*.mix minipack mismatch or corrupted asset).',
  'ACCESS_VIOLATION Storm.dll+0x24993': 'Storm.dll heap/string memory corruption (freed/invalid string or buffer overrun).',
  'ACCESS_VIOLATION Storm.dll+0x2498C': 'Storm.dll heap/string memory corruption (freed/invalid string or buffer overrun).',
  'ACCESS_VIOLATION Storm.dll+0x33E80': 'Storm.dll allocator/block corruption (memory exhaustion or corrupted heap block).',
  'ACCESS_VIOLATION Game.dll+0xD7066': 'JASS VM dereferencing a freed/dangling handle or destroyed timer/trigger/effect.',
  'ACCESS_VIOLATION Game.dll+0xD7073': 'JASS VM dereferencing a freed/dangling handle or destroyed timer/trigger/effect.',
  'ACCESS_VIOLATION NULL+0x0': 'Indirect call through null/freed object vtable (0x00000000).',
  'ACCESS_VIOLATION Game.dll+0x430C91': 'Game.dll unit/ability struct access with corrupted/null pointer.',
  'ACCESS_VIOLATION Game.dll+0x37A90': 'Game.dll struct field read (e.g. +0x374) on null/destroyed unit or widget.',
  'ACCESS_VIOLATION UjAPI.dll+0xCE855': 'Null pointer dereference inside UjAPI.dll native (check null handle/unit/frame arguments).',
  'ASSERT .\\funcs.cpp:75': '32-bit WC3 out-of-memory / failed allocation assertion.',
  'ASSERT .\\SFile.cpp:4072': '32-bit WC3 out-of-memory or MPQ file stream allocation failure.'
};

function parseArgs(argv) {
  let mode = 'diff';
  let fnName = null;
  let errorsLimit = 20;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--full') mode = 'full';
    else if (argv[i] === '--fn' && i + 1 < argv.length) {
      mode = 'fn';
      fnName = argv[++i];
    } else if (argv[i] === '--errors') {
      mode = 'errors';
      if (i + 1 < argv.length && /^\d+$/.test(argv[i + 1])) {
        errorsLimit = Math.max(1, parseInt(argv[++i], 10));
      }
    }
  }
  return { mode, fnName, errorsLimit };
}

function getDiffChangedLines(repoRoot) {
  const out = execSync('git diff -U0 -- map/war3map.j', { cwd: repoRoot, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  const changed = new Set();
  const re = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm;
  let m;
  while ((m = re.exec(out)) !== null) {
    const start = parseInt(m[1], 10);
    const count = m[2] !== undefined ? parseInt(m[2], 10) : 1;
    for (let l = start; l < start + Math.max(count, 1); l++) changed.add(l);
  }
  return changed;
}

function parseFunctions(lines) {
  const fns = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!cur) {
      const m = trimmed.match(/^function\s+([A-Za-z0-9_]+)\s+takes\b/);
      if (m) cur = { name: m[1], start: i + 1, end: i + 1 };
    } else if (/^endfunction\b/.test(trimmed)) {
      cur.end = i + 1;
      fns.push(cur);
      cur = null;
    }
  }
  return fns;
}

function scanFunction(fn, lines, issues) {
  let hasHideOrDisable = false;
  let hasRawRemove = false;
  let hasSafeRemove = false;
  let firstRawRemoveLine = 0;

  let localBranchDepth = 0;
  let localBranchKind = '';
  const ifStack = [];

  for (let ln = fn.start; ln <= fn.end; ln++) {
    const raw = lines[ln - 1];
    const code = raw.replace(/\/\/.*$/, '');
    const trimmed = code.trim();

    if (/\bAntiHackEnable\w*\s*\(\s*true\b/i.test(trimmed)) {
      issues.push({
        severity: 'error',
        kind: 'antihack-enabled',
        fn: fn.name,
        line: ln,
        detail: 'AntiHackEnable*(true) can trigger silent loading-screen exits on some clients.'
      });
    }

    if (/\bBlzUnit(?:Hide|Disable)Ability\b/.test(trimmed)) hasHideOrDisable = true;
    if (/\bSafeRemoveUnitAbility\b/.test(trimmed)) hasSafeRemove = true;
    if (/\bUnitRemoveAbility\b/.test(trimmed) && fn.name !== 'SafeRemoveUnitAbility') {
      hasRawRemove = true;
      if (!firstRawRemoveLine) firstRawRemoveLine = ln;
    }

    const strMatches = trimmed.match(/"(?:[^"\\]|\\.)*"/g);
    if (strMatches) {
      for (const s of strMatches) {
        if (Buffer.byteLength(s, 'utf8') > 900) {
          issues.push({
            severity: 'warn',
            kind: 'long-string-literal',
            fn: fn.name,
            line: ln,
            detail: `String literal is ${Buffer.byteLength(s, 'utf8')} bytes (approaches WC3 1023-byte limit).`
          });
        }
      }
    }

    if (/^if\b/.test(trimmed)) {
      const isLocalPlayer = /\bGetLocalPlayer\s*\(/.test(trimmed);
      const isLangEn = /\bLANG_EN\b/.test(trimmed);
      ifStack.push(isLocalPlayer ? 'GetLocalPlayer' : isLangEn ? 'LANG_EN' : '');
      if (isLocalPlayer || isLangEn) {
        localBranchDepth++;
        localBranchKind = isLocalPlayer ? 'GetLocalPlayer' : 'LANG_EN';
      }
    } else if (/^endif\b/.test(trimmed)) {
      const popped = ifStack.pop();
      if (popped) localBranchDepth = Math.max(0, localBranchDepth - 1);
    } else if (localBranchDepth > 0) {
      if (/\b(?:CreateUnit|CreateTimer|CreateGroup|CreateTrigger|AddSpecialEffect|GetRandomInt|GetRandomReal|UnitAddAbility|UnitRemoveAbility)\b/.test(trimmed)) {
        issues.push({
          severity: 'warn',
          kind: 'local-branch-desync',
          fn: fn.name,
          line: ln,
          detail: `Synced operation inside ${localBranchKind} branch: ${trimmed.slice(0, 90)}`
        });
      }
    }
  }

  if (hasHideOrDisable && hasRawRemove && !hasSafeRemove) {
    issues.push({
      severity: 'warn',
      kind: 'raw-remove-ability',
      fn: fn.name,
      line: firstRawRemoveLine,
      detail: 'Calls BlzUnitHide/DisableAbility and UnitRemoveAbility without SafeRemoveUnitAbility (CAbility underflow risk).'
    });
  }
}

function analyzeErrors(env, limit) {
  const errorsDir = env.wc3Dir ? path.join(env.wc3Dir, 'Errors') : null;
  if (!errorsDir || !fs.existsSync(errorsDir)) {
    console.error('WC3 Errors directory not found (check CB_WC3_DIR).');
    process.exit(1);
  }

  const files = fs.readdirSync(errorsDir).filter((f) => f.endsWith('.txt')).sort().reverse();
  const buckets = new Map();
  let matched = 0;

  for (const f of files) {
    const txt = fs.readFileSync(path.join(errorsDir, f), 'utf8');
    if (!/Choice[_ ]Battle/i.test(txt)) continue;
    if (!/1\.1\.35\.343|UjAPI.*343/i.test(txt)) continue;
    matched++;

    const mapM = (txt.match(/Choice[_ ]Battle[^\r\n\\/]*\.w3x/i) || [''])[0];
    const fileLine = txt.match(/File:\s*(.+)\r?\nLine:\s*(\d+)/);
    let key;
    if (fileLine) {
      key = `ASSERT ${fileLine[1].trim()}:${fileLine[2]}`;
    } else {
      const excM = txt.match(/Exception:\s*(0x[0-9A-Fa-f]+)\s*\(([^)]+)\)\s*at\s*[0-9A-Fa-f]+:([0-9A-Fa-f]+)/);
      if (!excM) {
        key = 'OTHER';
      } else {
        const addr = parseInt(excM[3], 16);
        let modName = 'unknown';
        let rva = addr;
        const modRe = /0x([0-9A-Fa-f]{8})\s*-\s*0x([0-9A-Fa-f]{8})[^\r\n]*?([^\\\r\n]+\.(?:dll|exe|mix|asi|flt))/gi;
        let mm;
        while ((mm = modRe.exec(txt)) !== null) {
          const lo = parseInt(mm[1], 16);
          const hi = parseInt(mm[2], 16);
          if (addr >= lo && addr < hi) {
            modName = mm[3].trim();
            rva = addr - lo;
            break;
          }
        }
        if (addr === 0) {
          modName = 'NULL';
          rva = 0;
        }
        key = `${excM[2]} ${modName}+0x${rva.toString(16).toUpperCase()}`;
      }
    }

    if (!buckets.has(key)) {
      const entry = { key, count: 0, latest: f, latestMap: mapM };
      if (KNOWN_343_SIGNATURES[key]) entry.cause = KNOWN_343_SIGNATURES[key];
      buckets.set(key, entry);
    }
    buckets.get(key).count++;
  }

  const top = [...buckets.values()].sort((a, b) => b.count - a.count).slice(0, limit);
  console.log(JSON.stringify({ errorsDir, matched, distinct: buckets.size, top }, null, 2));
}

function main() {
  const { mode, fnName, errorsLimit } = parseArgs(process.argv.slice(2));
  const env = resolveEnv();

  if (mode === 'errors') {
    analyzeErrors(env, errorsLimit);
    return;
  }

  const war3mapPath = path.join(env.repoRoot, 'map', 'war3map.j');
  const lines = fs.readFileSync(war3mapPath, 'utf8').split(/\r?\n/);
  const fns = parseFunctions(lines);

  let targets = [];
  if (mode === 'full') {
    targets = fns;
  } else if (mode === 'fn') {
    targets = fns.filter((f) => f.name === fnName);
  } else {
    const changed = getDiffChangedLines(env.repoRoot);
    targets = fns.filter((f) => {
      for (let l = f.start; l <= f.end; l++) {
        if (changed.has(l)) return true;
      }
      return false;
    });
  }

  const issues = [];
  for (const fn of targets) {
    scanFunction(fn, lines, issues);
  }

  const truncated = issues.length > MAX_ISSUES ? issues.length - MAX_ISSUES : 0;
  const out = {
    mode,
    scannedFunctions: targets.length,
    issuesCount: issues.length,
    issues: issues.slice(0, MAX_ISSUES)
  };
  if (truncated > 0) out.truncated = truncated;
  console.log(JSON.stringify(out, null, 2));
}

main();
