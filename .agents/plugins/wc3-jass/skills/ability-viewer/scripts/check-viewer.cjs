'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const {
    findRepoDir, findViewerDir, findWarcraftDir, findDefaultW3x, listGameArchives
} = require('./_resolve.cjs');

const repoDir = findRepoDir();
const viewerDir = findViewerDir(repoDir);
const warcraftDir = findWarcraftDir(viewerDir);
const w3x = findDefaultW3x(viewerDir, warcraftDir);

console.log('repoDir:    ', repoDir);
console.log('viewerDir:  ', viewerDir);
console.log('warcraftDir:', warcraftDir || '(NOT FOUND)');
console.log('startupMap: ', w3x || '(NOT FOUND)');

let failed = 0;
const jsFiles = fs.readdirSync(viewerDir).filter(f => /\.(js|cjs)$/i.test(f));
if (fs.existsSync(path.join(viewerDir, 'lib', 'war3-model.js'))) jsFiles.push(path.join('lib', 'war3-model.js'));
if (fs.existsSync(path.join(viewerDir, 'lib', 'mpq.cjs'))) jsFiles.push(path.join('lib', 'mpq.cjs'));

for (const rel of jsFiles) {
    try {
        execFileSync(process.execPath, ['--check', path.join(viewerDir, rel)], { stdio: 'pipe' });
    } catch (e) {
        console.error('SYNTAX ERROR:', rel, e.stderr?.toString() || e.message);
        failed++;
    }
}
console.log(`JS/CJS syntax check: ${jsFiles.length - failed}/${jsFiles.length} OK`);

const { MPQ } = require(path.join(viewerDir, 'lib', 'mpq.cjs'));
const { packs, base } = listGameArchives(viewerDir, warcraftDir);
let okArchives = 0;
for (const file of [...packs, ...base]) {
    try {
        const mpq = MPQ.open(file);
        mpq.close();
        okArchives++;
    } catch (e) {
        console.error('ARCHIVE ERROR:', file, e.message);
        failed++;
    }
}
console.log(`WC3 archives: ${packs.length} packs + ${base.length} base MPQs (${okArchives} readable)`);

const lniScript = path.join(repoDir, 'map', 'war3map.j');
console.log('LNI war3map.j:', fs.existsSync(lniScript) ? 'OK' : 'MISSING');
if (w3x) {
    try {
        const mpq = MPQ.open(w3x);
        const hasJ = Boolean(mpq.read('war3map.j') || mpq.read('Scripts\\war3map.j'));
        mpq.close();
        console.log('W3X map readable:', hasJ ? 'OK (with JASS)' : 'OK (no war3map.j)');
    } catch (e) {
        console.error('W3X ERROR:', e.message);
        failed++;
    }
}

process.exit(failed ? 1 : 0);
