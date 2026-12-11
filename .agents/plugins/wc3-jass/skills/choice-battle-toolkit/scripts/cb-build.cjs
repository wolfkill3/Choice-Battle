'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const args = process.argv.slice(2);
const target = (args.find(a => !a.startsWith('--')) || 'base').toLowerCase();
const runLang = args.includes('--lang');

if (!['base', 'all'].includes(target) && !/^beta\d+$/.test(target)) {
  console.error('Usage: node cb-build.cjs [base|beta<N>|all] [--lang]');
  process.exit(1);
}

if (!env.pjass || !env.commonJ || !env.blizzardJ || !env.w2l) {
  console.error('Missing build tool paths. Run: node cb-inspect.cjs env');
  console.error(JSON.stringify({ pjass: env.pjass, commonJ: env.commonJ, blizzardJ: env.blizzardJ, w2l: env.w2l }));
  process.exit(1);
}
if (!env.outDirs.length) {
  console.error('No existing output directories found in AssembleMap.bat files.');
  process.exit(1);
}

function runOrFail(cmd, cmdArgs, cwd) {
  const r = cp.spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}

const jassPath = path.join(env.repoRoot, 'map', 'war3map.j');

if (runLang) {
  console.log('[cb-build] Regenerating LANG_DATA...');
  runOrFail('node', [path.join(env.repoRoot, 'tools', 'lang', 'gen.js'), env.repoRoot], env.repoRoot);
}

console.log('[cb-build] Running pjass +shadow +filter...');
runOrFail(env.pjass, ['+shadow', '+filter', env.commonJ, env.blizzardJ, jassPath], env.repoRoot);

const betaTagFiles = [
  path.join(env.repoRoot, 'table', 'w3i.ini'),
  path.join(env.repoRoot, 'map', 'war3mapskin.txt'),
  path.join(env.repoRoot, 'table', 'en', 'war3mapskin.txt'),
  jassPath
];

function applyBetaLabel(betaNum) {
  const backups = new Map();
  const label = `Beta ${betaNum}`;
  for (const fp of betaTagFiles) {
    const orig = fs.readFileSync(fp, 'utf8');
    backups.set(fp, orig);
    let mod = orig
      .replace(/(map_name\s*=\s*"Choice Battle v\d+\.\d+(?:\.\d+)*)(?:\s+Beta\s*\d+)?(\s+U=)/g, `$1 ${label}$2`)
      .replace(/(Choice Battle \|r\|c0000FFFFv\d+\.\d+(?:\.\d+)*)(?:\s+Beta\s*\d+)?((?:\s+EN)?\|r)/g, `$1 ${label}$2`);
    if (mod !== orig) fs.writeFileSync(fp, mod, 'utf8');
  }
  return () => {
    for (const [fp, orig] of backups) fs.writeFileSync(fp, orig, 'utf8');
  };
}

function buildSlk(fileName) {
  const primaryOut = path.join(env.outDirs[0], fileName);
  console.log(`[cb-build] w2l slk -> ${primaryOut}`);
  runOrFail(env.w2l, ['slk', env.repoRoot, primaryOut], env.repoRoot);
  for (let i = 1; i < env.outDirs.length; i++) {
    const copyOut = path.join(env.outDirs[i], fileName);
    fs.copyFileSync(primaryOut, copyOut);
    console.log(`[cb-build] copied -> ${copyOut}`);
  }
}

const baseFile = env.mapFile; // e.g. Choice_Battle_3_8_5.w3x
const stem = baseFile.replace(/\.w3x$/i, '');

if (target === 'base' || target === 'all') {
  buildSlk(baseFile);
}

if (target.startsWith('beta') || target === 'all') {
  const num = target === 'all' ? '3' : target.replace('beta', '');
  const restore = applyBetaLabel(num);
  try {
    buildSlk(`${stem}_Beta${num}.w3x`);
  } finally {
    restore();
    console.log('[cb-build] Restored clean base map names.');
  }
}

console.log('[cb-build] Done.');
