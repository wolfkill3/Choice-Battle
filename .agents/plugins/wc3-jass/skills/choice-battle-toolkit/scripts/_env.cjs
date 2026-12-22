'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir || process.cwd());
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(dir, 'map', 'war3map.j')) && fs.existsSync(path.join(dir, 'table', 'ability.ini'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(__dirname, '..', '..', '..', '..', '..', '..');
}

function firstExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function parseBatPaths(repoRoot) {
  const batNames = ['[Pinkie]AssembleMap.bat', '[PinkieWork]AssembleMap.bat', 'AssembleMap.bat', '[Prince]AssembleMap.bat'];
  const found = { pjass: [], commonJ: [], blizzardJ: [], w2l: [], outDirs: [], mapFile: null };
  for (const name of batNames) {
    const p = path.join(repoRoot, 'map', name);
    if (!fs.existsSync(p)) continue;
    const txt = fs.readFileSync(p, 'utf8');
    const q = [...txt.matchAll(/"([^"]+)"/g)].map(m => m[1]);
    for (const s of q) {
      const low = s.toLowerCase();
      if (low.endsWith('pjass.exe')) found.pjass.push(s);
      else if (low.endsWith('common.j')) found.commonJ.push(s);
      else if (low.endsWith('blizzard.j')) found.blizzardJ.push(s);
      else if (low.endsWith('w2l.exe')) found.w2l.push(s);
      else if (low.endsWith('.w3x') && !s.includes('%') && path.isAbsolute(s)) {
        if (!found.mapFile) found.mapFile = path.basename(s);
        const d = path.dirname(s);
        if (fs.existsSync(d)) found.outDirs.push(d);
      }
    }
  }
  return found;
}

function resolveEnv(startDir) {
  const repoRoot = findRepoRoot(startDir);
  const bat = parseBatPaths(repoRoot);
  const home = os.homedir();

  const pjass = firstExisting([
    process.env.CB_PJASS,
    ...bat.pjass,
    'C:\\pjass.exe',
    path.join(home, 'Downloads', 'pjass.exe')
  ]);
  const commonJ = firstExisting([
    process.env.CB_COMMON_J,
    ...bat.commonJ,
    'C:\\common.j',
    path.join(home, 'Downloads', 'common.j')
  ]);
  const blizzardJ = firstExisting([
    process.env.CB_BLIZZARD_J,
    ...bat.blizzardJ,
    'C:\\Blizzard.j',
    path.join(home, 'Downloads', 'Blizzard.j')
  ]);
  const w2l = firstExisting([
    process.env.CB_W2L,
    ...bat.w2l,
    path.join(home, 'Downloads', 'w3x2lni_enUS_v2.7.2', 'w2l.exe'),
    path.join(home, 'Downloads', 'w3x2lni_enUS_v2.7.1', 'w2l.exe')
  ]);
  const wc3Dir = firstExisting([
    process.env.CB_WC3_DIR,
    process.env.CHOICE_WARCRAFT_DIR,
    'C:\\Program Files (x86)\\Warcraft III',
    'C:\\Program Files (x86)\\Warcraft 3 Frozen Throne',
    'D:\\Warcraft III'
  ]);

  const modelCandidates = [
    ...(process.env.CB_MODELS_DIRS ? process.env.CB_MODELS_DIRS.split(';') : []),
    'F:\\ChoiceModels',
    'F:\\ChoiceModelsMinipack38',
    'D:\\ChoiceModels',
    'C:\\Choice\\ChoiceModels',
    path.join(repoRoot, 'resource')
  ];
  const modelDirs = [...new Set(modelCandidates.filter(p => p && fs.existsSync(p)))];

  // Deduplicate existing output directories from bat files
  const outDirs = [...new Set(bat.outDirs)];
  const mapFile = bat.mapFile || 'Choice_Battle_3_10_2.w3x';
  const changelogDir = firstExisting([
    process.env.CB_CHANGELOG_DIR,
    ...outDirs.filter(d => !/warcraft/i.test(d)),
    'C:\\Games\\Choice',
    'C:\\Choice',
    path.join(repoRoot, 'changelog')
  ]);

  return { repoRoot, pjass, commonJ, blizzardJ, w2l, wc3Dir, modelDirs, outDirs, mapFile, changelogDir };
}

module.exports = { findRepoRoot, resolveEnv };
