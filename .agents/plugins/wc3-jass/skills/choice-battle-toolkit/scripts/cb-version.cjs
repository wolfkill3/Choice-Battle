'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const [cmd, arg] = process.argv.slice(2);

const textFiles = [
  path.join(env.repoRoot, 'table', 'w3i.ini'),
  path.join(env.repoRoot, 'map', 'war3mapskin.txt'),
  path.join(env.repoRoot, 'table', 'en', 'war3mapskin.txt'),
  path.join(env.repoRoot, 'map', 'war3map.j')
];

const batFiles = [
  '[Pinkie]AssembleMap.bat',
  '[PinkieWork]AssembleMap.bat',
  'AssembleMap.bat',
  '[Prince]AssembleMap.bat'
].map(n => path.join(env.repoRoot, 'map', n)).filter(fs.existsSync);

function currentVersion() {
  const w3i = fs.readFileSync(path.join(env.repoRoot, 'table', 'w3i.ini'), 'utf8');
  const m = w3i.match(/Choice Battle v(\d+\.\d+(?:\.\d+)*)/);
  return m ? m[1] : null;
}

if (cmd === 'show' || !cmd) {
  const ver = currentVersion();
  const w3iLine = (fs.readFileSync(path.join(env.repoRoot, 'table', 'w3i.ini'), 'utf8').match(/^map_name\s*=.*$/m) || [''])[0];
  console.log(JSON.stringify({ version: ver, mapFile: env.mapFile, w3iLine, batFiles: batFiles.map(p => path.basename(p)) }, null, 2));
  process.exit(0);
}

if (cmd === 'set') {
  if (!arg || !/^\d+\.\d+(?:\.\d+)*$/.test(arg)) {
    console.error('Usage: node cb-version.cjs set <X.Y.Z>  (e.g. 3.8.6)');
    process.exit(1);
  }
  const newDot = arg;
  const newUnd = arg.replace(/\./g, '_');
  const updated = [];
  for (const fp of textFiles) {
    if (!fs.existsSync(fp)) continue;
    const orig = fs.readFileSync(fp, 'utf8');
    const mod = orig
      .replace(/(Choice Battle v)\d+\.\d+(?:\.\d+)*/g, `$1${newDot}`)
      .replace(/(Choice Battle \|r\|c0000FFFFv)\d+\.\d+(?:\.\d+)*/g, `$1${newDot}`);
    if (mod !== orig) { fs.writeFileSync(fp, mod, 'utf8'); updated.push(path.relative(env.repoRoot, fp)); }
  }
  for (const fp of batFiles) {
    const orig = fs.readFileSync(fp, 'utf8');
    const mod = orig.replace(/(Choice_Battle_)\d+_\d+(?:_\d+)*/g, `$1${newUnd}`);
    if (mod !== orig) { fs.writeFileSync(fp, mod, 'utf8'); updated.push(path.relative(env.repoRoot, fp)); }
  }
  console.log(JSON.stringify({ setVersion: newDot, fileTag: newUnd, updated }, null, 2));
  process.exit(0);
}

if (cmd === 'beta') {
  if (!arg || !/^\d+$/.test(arg)) {
    console.error('Usage: node cb-version.cjs beta <N>  (e.g. 4)');
    process.exit(1);
  }
  const r = cp.spawnSync('node', [path.join(__dirname, 'cb-build.cjs'), `beta${arg}`], { cwd: env.repoRoot, stdio: 'inherit' });
  process.exit(r.status || 0);
}

console.error('Usage: node cb-version.cjs <show | set X.Y.Z | beta N>');
process.exit(1);
