'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    findRepoDir, findViewerDir, findWarcraftDir, listGameArchives
} = require('./_resolve.cjs');

const pattern = process.argv[2];
if (!pattern) {
    console.error('Usage: node check-blp.cjs <pathOrSubstring>');
    process.exit(1);
}

const repoDir = findRepoDir();
const viewerDir = findViewerDir(repoDir);
const warcraftDir = findWarcraftDir(viewerDir);
const { MPQ } = require(path.join(viewerDir, 'lib', 'mpq.cjs'));
const war3 = require(path.join(viewerDir, 'lib', 'war3-model.js'));

function inspectBlp(sourceLabel, relPath, buf) {
    try {
        const blp = war3.decodeBLP(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
        const img = war3.getBLPImageData(blp, 0);
        const w = blp.width, h = blp.height;
        const px = (x, y) => [img.data[(y * w + x) * 4], img.data[(y * w + x) * 4 + 1], img.data[(y * w + x) * 4 + 2], img.data[(y * w + x) * 4 + 3]];
        const corner = px(0, 0);
        const center = px(w >> 1, h >> 1);
        const uniq = new Set();
        const step = Math.max(1, Math.floor((w * h) / 64));
        for (let i = 0; i < w * h; i += step) {
            uniq.add(`${img.data[i * 4]},${img.data[i * 4 + 1]},${img.data[i * 4 + 2]},${img.data[i * 4 + 3]}`);
        }
        const warn = (w <= 8 && h <= 8 && uniq.size === 1) ? ' [WARN: SOLID 8x8 PLACEHOLDER!]' : '';
        console.log(`${sourceLabel} | ${relPath} | ${w}x${h} | ${buf.length}B | content=${blp.content} alphaBits=${blp.alphaBits} | corner=[${corner}] center=[${center}]${warn}`);
    } catch (e) {
        console.log(`${sourceLabel} | ${relPath} | ${buf.length}B | DECODE ERROR: ${e.message}`);
    }
}

const needle = pattern.replaceAll('/', '\\').toLowerCase();
let found = 0;

// 1. Check LNI resource/
const resRoot = path.join(repoDir, 'resource');
if (fs.existsSync(resRoot)) {
    const stack = [resRoot];
    while (stack.length) {
        const dir = stack.pop();
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) stack.push(full);
            else if (/\.blp$/i.test(entry.name)) {
                const rel = path.relative(resRoot, full);
                if (rel.toLowerCase().includes(needle)) {
                    inspectBlp('LNI resource/', rel, fs.readFileSync(full));
                    found++;
                }
            }
        }
    }
}

// 2. Check all WC3 packs + base MPQs
const archives = listGameArchives(viewerDir, warcraftDir).all;
for (const file of archives) {
    let mpq;
    try { mpq = MPQ.open(file); } catch { continue; }
    const label = path.basename(file);
    const direct = mpq.read(pattern.replaceAll('/', '\\'));
    const seen = new Set();
    if (direct && /\.blp$/i.test(pattern)) {
        const norm = pattern.replaceAll('/', '\\');
        inspectBlp(label, norm, direct);
        seen.add(norm.toLowerCase());
        found++;
    }
    const lf = mpq.read('(listfile)');
    if (lf) {
        for (const line of lf.toString('utf8').split(/\r?\n/)) {
            const clean = line.trim();
            if (!/\.blp$/i.test(clean) || !clean.toLowerCase().includes(needle)) continue;
            if (seen.has(clean.toLowerCase())) continue;
            const buf = mpq.read(clean);
            if (buf) {
                inspectBlp(label, clean, buf);
                seen.add(clean.toLowerCase());
                found++;
            }
        }
    }
    mpq.close();
}

if (!found) console.log(`No BLP files matched "${pattern}".`);
