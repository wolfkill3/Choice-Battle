'use strict';

const fs = require('node:fs');
const path = require('node:path');

function isDir(dir) {
    try { return Boolean(dir) && fs.statSync(dir).isDirectory(); } catch { return false; }
}

function readJsonSafe(file) {
    try {
        if (!fs.existsSync(file)) return {};
        return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch { return {}; }
}

function findRepoDir() {
    if (process.env.CHOICE_MAP_DIR && fs.existsSync(path.join(process.env.CHOICE_MAP_DIR, 'map', 'war3map.j'))) {
        return path.resolve(process.env.CHOICE_MAP_DIR);
    }
    let cur = __dirname;
    for (let i = 0; i < 8; i++) {
        if (fs.existsSync(path.join(cur, 'map', 'war3map.j'))) return cur;
        const parent = path.dirname(cur);
        if (parent === cur) break;
        cur = parent;
    }
    return process.cwd();
}

function findViewerDir(repoDir) {
    const envDir = process.env.CHOICE_VIEWER_DIR;
    if (envDir && fs.existsSync(path.join(envDir, 'server.cjs'))) return path.resolve(envDir);
    let cur = repoDir;
    for (let i = 0; i < 5; i++) {
        const candidate = path.join(cur, 'AbilityViewer');
        if (fs.existsSync(path.join(candidate, 'server.cjs'))) return candidate;
        const parent = path.dirname(cur);
        if (parent === cur) break;
        cur = parent;
    }
    for (const candidate of [
        'C:/Games/Choice/AbilityViewer',
        'C:/Choice/AbilityViewer',
        'D:/Choice/AbilityViewer'
    ]) {
        if (fs.existsSync(path.join(candidate, 'server.cjs'))) return path.resolve(candidate);
    }
    throw Error('AbilityViewer not found. Set CHOICE_VIEWER_DIR or place AbilityViewer next to the Choice-Battle repo.');
}

function findWarcraftDir(viewerDir) {
    const settings = readJsonSafe(path.join(viewerDir, 'viewer-settings.json'));
    const config = readJsonSafe(path.join(viewerDir, 'config.json'));
    const candidates = [
        settings.warcraftDir,
        process.env.CHOICE_WARCRAFT_DIR,
        config.warcraftDir,
        'C:/Program Files (x86)/Warcraft III',
        'C:/Program Files (x86)/Warcraft 3 Frozen Throne',
        'C:/Program Files/Warcraft III',
        'C:/Games/Warcraft III',
        'D:/Games/Warcraft III',
        'E:/Games/Warcraft 3'
    ].filter(Boolean);
    for (const dir of candidates) {
        if (isDir(dir) && (fs.existsSync(path.join(dir, 'war3.mpq')) || fs.existsSync(path.join(dir, 'War3x.mpq')))) {
            return path.resolve(dir);
        }
    }
    return '';
}

function findDefaultW3x(viewerDir, warcraftDir) {
    const settings = readJsonSafe(path.join(viewerDir, 'viewer-settings.json'));
    const config = readJsonSafe(path.join(viewerDir, 'config.json'));
    for (const candidate of [settings.startupMap, config.startupMap]) {
        if (candidate && fs.existsSync(candidate)) return path.resolve(candidate);
    }
    if (warcraftDir) {
        const dl = path.join(warcraftDir, 'Maps', 'Download');
        if (isDir(dl)) {
            const maps = fs.readdirSync(dl)
                .filter(name => /^Choice_Battle_\d+_\d+_\d+.*\.w3[xm]$/i.test(name))
                .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
            if (maps.length) return path.join(dl, maps[0]);
        }
    }
    return '';
}

function listGameArchives(viewerDir, warcraftDir) {
    const config = readJsonSafe(path.join(viewerDir, 'config.json'));
    const settings = readJsonSafe(path.join(viewerDir, 'viewer-settings.json'));
    const extra = [
        ...(Array.isArray(settings.paths) ? settings.paths : []),
        ...(Array.isArray(config.packs) ? config.packs : [])
    ].filter(f => typeof f === 'string' && f).map(f => path.resolve(viewerDir, f));

    const gamePacks = [];
    if (isDir(warcraftDir)) {
        for (const folder of ['Patches', 'MPQs']) {
            const dir = path.join(warcraftDir, 'UjAPI', folder);
            if (!isDir(dir)) continue;
            for (const name of fs.readdirSync(dir)) {
                if (/\.(mix|mpq)$/i.test(name)) gamePacks.push(path.join(dir, name));
            }
        }
        const miles = path.join(warcraftDir, 'redist', 'miles');
        if (isDir(miles)) {
            for (const name of fs.readdirSync(miles)) {
                if (/\.mix$/i.test(name)) gamePacks.push(path.join(miles, name));
            }
        }
        const uj = path.join(warcraftDir, 'UjAPIFiles', 'UjAPI.mpq');
        if (fs.existsSync(uj)) gamePacks.push(uj);
    }

    const base = isDir(warcraftDir)
        ? ['War3Patch.mpq', 'War3x.mpq', 'War3xlocal.mpq', 'war3.mpq'].map(n => path.join(warcraftDir, n)).filter(f => fs.existsSync(f))
        : [];
    const baseKeys = new Set(base.map(f => f.toLowerCase()));
    const dedup = new Map();
    for (const file of [...extra, ...gamePacks]) {
        if (!fs.existsSync(file)) continue;
        const key = file.toLowerCase();
        if (!baseKeys.has(key) && !dedup.has(key)) dedup.set(key, file);
    }
    const sorted = [...dedup.values()].sort((a, b) => {
        const pa = path.basename(a).match(/^\[+/)?.[0].length ?? 0;
        const pb = path.basename(b).match(/^\[+/)?.[0].length ?? 0;
        if (pb !== pa) return pb - pa;
        return path.basename(a).toLowerCase().localeCompare(path.basename(b).toLowerCase());
    });
    return { packs: sorted, base, all: [...sorted, ...base] };
}

function lniReadAsset(lniDir, name) {
    const clean = name.replaceAll('\\', '/').replace(/^\/+/, '');
    if (!clean || clean.includes('..')) return null;
    const alias = clean.replace(/\.md([lx])$/i, (_, s) => s.toLowerCase() === 'l' ? '.mdx' : '.mdl');
    const variants = alias !== clean ? [clean, alias] : [clean];
    for (const root of ['resource', 'sound', 'map']) {
        const base = path.resolve(lniDir, root);
        for (const rel of variants) {
            const candidate = path.resolve(base, rel);
            if (!candidate.toLowerCase().startsWith((base + path.sep).toLowerCase())) continue;
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return fs.readFileSync(candidate);
        }
    }
    return null;
}

module.exports = {
    isDir,
    readJsonSafe,
    findRepoDir,
    findViewerDir,
    findWarcraftDir,
    findDefaultW3x,
    listGameArchives,
    lniReadAsset
};
