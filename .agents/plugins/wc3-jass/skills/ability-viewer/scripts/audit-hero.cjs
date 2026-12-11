'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {
    findRepoDir, findViewerDir, findWarcraftDir, findDefaultW3x,
    listGameArchives, lniReadAsset
} = require('./_resolve.cjs');

const args = process.argv.slice(2);
const query = args.find(a => !a.startsWith('-'));
if (!query) {
    console.error('Usage: node audit-hero.cjs <abilityPrefix|rawcode|unitId|heroName> [--lni|--w3x] [--map <path>]');
    process.exit(1);
}
const useW3x = args.includes('--w3x') || args.includes('--map');
const mapFlagIndex = args.indexOf('--map');
const explicitMap = mapFlagIndex >= 0 ? args[mapFlagIndex + 1] : '';

const repoDir = findRepoDir();
const viewerDir = findViewerDir(repoDir);
const warcraftDir = findWarcraftDir(viewerDir);
const { MPQ } = require(path.join(viewerDir, 'lib', 'mpq.cjs'));
const { loadMapProject, loadLniProject, extractAbility } = require(path.join(viewerDir, 'map-project.cjs'));
const { auditMap } = require(path.join(viewerDir, 'map-audit.cjs'));
const fields = require(path.join(viewerDir, 'object-data.js'));
const catalog = require(path.join(viewerDir, 'catalog.cjs'));

const archives = listGameArchives(viewerDir, warcraftDir).all.map(file => {
    try { return { name: path.basename(file), mpq: MPQ.open(file) }; } catch { return null; }
}).filter(Boolean);

let mapMpq = null;
let project;
if (useW3x) {
    const mapFile = explicitMap ? path.resolve(explicitMap) : findDefaultW3x(viewerDir, warcraftDir);
    if (!mapFile || !fs.existsSync(mapFile)) {
        console.error('W3X map not found:', mapFile || '(none)');
        process.exit(1);
    }
    mapMpq = MPQ.open(mapFile);
    project = loadMapProject(mapMpq, path.basename(mapFile));
} else {
    project = loadLniProject(repoDir);
}

function readAsset(name) {
    const alias = name.replace(/\.md([lx])$/i, (_, s) => s.toLowerCase() === 'l' ? '.mdx' : '.mdl');
    if (project.lniDir) {
        const local = lniReadAsset(project.lniDir, name);
        if (local) return { data: local, pack: project.label };
    } else if (mapMpq) {
        const m = mapMpq.read(name) || (alias !== name ? mapMpq.read(alias) : null);
        if (m) return { data: m, pack: project.label };
    }
    for (const a of archives) {
        try {
            const d = a.mpq.read(name) || (alias !== name ? a.mpq.read(alias) : null);
            if (d) return { data: d, pack: a.name };
        } catch {}
    }
    return null;
}

const qLower = query.toLowerCase();
const matchedUnitIds = new Set(
    Object.entries(project.units)
        .filter(([id, u]) => id.toLowerCase() === qLower || (u.unam || '').toLowerCase().includes(qLower))
        .map(([id]) => id)
);

project.entries = project.entries.filter(e => {
    if (e.id.toLowerCase().startsWith(qLower)) return true;
    if ((e.name || '').toLowerCase().includes(qLower)) return true;
    if (e.units.some(u => matchedUnitIds.has(u))) return true;
    return false;
});

if (!project.entries.length) {
    console.log(`No abilities matched "${query}" in ${project.label}.`);
    if (mapMpq) mapMpq.close();
    for (const a of archives) a.mpq.close();
    process.exit(0);
}

const engine = vm.createContext({ ...fields });
vm.runInContext(fs.readFileSync(path.join(viewerDir, 'jass-preview.js'), 'utf8'), engine, { filename: 'jass-preview.js' });
const { parseJassScene, previewJass } = vm.runInContext('({parseJassScene,previewJass})', engine);

(async () => {
    console.log(`Source: ${project.label} | WC3: ${warcraftDir || '(not found)'} | Archives: ${archives.length} | Matched abilities: ${project.entries.length}`);
    const stockAbilities = catalog.query(new URLSearchParams('type=ability-data'));
    const stockUnits = catalog.query(new URLSearchParams('type=unit-models')).unitData;

    await auditMap(project, {
        stockAbilities,
        stockUnits,
        readAsset,
        emit: ev => {
            if (ev.type !== 'result') return;
            const { counts, total, skipped, rows } = ev.report;
            console.log(`Summary: ok=${counts.ok}, warnings=${counts.warnings}, failed=${counts.failed}, unlinked=${counts.unlinked} (total=${total}, skipped=${skipped})`);
            for (const r of rows) {
                const parts = [
                    `${r.id}${r.unit ? ` [${r.unit}]` : ''}${r.variant ? ` (${r.variant})` : ''} => ${r.status}`,
                    `entry=${r.entry || '-'}`,
                    `fx=${r.effects ?? 0}`,
                    `models=${r.models ?? 0}`,
                    `dur=${Number(r.duration ?? 0)}ms`
                ];
                if (r.error) parts.push(`ERR=${r.error}`);
                if (r.resources?.length) parts.push(`MISSING_RES=${JSON.stringify(r.resources)}`);
                if (r.calls?.length) parts.push(`UNSUPPORTED=${r.calls.join(',')}`);
                if (r.constants?.length) parts.push(`MISSING_CONST=${r.constants.join(',')}`);
                if (r.invalidTransform) parts.push('INVALID_TRANSFORM');
                console.log(parts.join(' | '));
            }
        },
        stopped: () => false
    });

    // Quick audio & morph check across matched abilities
    const abilityData = fields.mergeObjectData(stockAbilities, project.abilities);
    const unitData = fields.mergeObjectData(stockUnits, project.units);
    const units = Object.fromEntries(Object.keys(unitData).map(id => [id, fields.objectField(unitData, id, 'umdl')]).filter(([, f]) => f));
    const commonSource = ['SR', 'SR1', 'Condition_Base', 'BaseBool'].map(n => project.index?.funcs.get(n)?.source).filter(Boolean).join('\n\n');
    const common = parseJassScene(commonSource);
    const support = { source: commonSource, sounds: project.index?.rawSounds || {}, buffs: project.buffs, scenery: project.scenery };
    let soundsChecked = 0;
    const missingSounds = [];
    for (const entry of project.entries) {
        if (!entry.script || !project.index) continue;
        const unit = entry.units[0] || '';
        const variants = project.variants[entry.id] || [undefined];
        const variant = variants.find(v => v?.id === entry.id) || variants[0];
        const found = extractAbility(project.index, entry.id, variant?.entry, variant?.priority);
        if (!found.entry) continue;
        try {
            const program = parseJassScene(found.source);
            for (const [n, fn] of common.functions) if (!program.functions.has(n)) program.functions.set(n, fn);
            const cast = fields.castObject(abilityData, entry.id);
            cast.variant = variant;
            const plan = previewJass(program, {
                entry: found.entry, targetX: variant?.previewTarget?.x ?? 600, targetY: variant?.previewTarget?.y ?? 160,
                mode: 'hit', seed: 17, damage: found.passive, paths: project.index.sounds, units, effectPaths: project.index.effects,
                actorModels: { caster: units[unit], target: 'Units\\Human\\Footman\\Footman.mdx' },
                cast, mapSupport: support, unitData, actorIds: { caster: unit }
            });
            for (const sf of new Set((plan.audio || []).map(a => a[1]).filter(Boolean))) {
                soundsChecked++;
                if (!readAsset(sf)) missingSounds.push(`${entry.id}: ${sf}`);
            }
        } catch {}
    }
    console.log(`Audio cues checked: ${soundsChecked} | Missing sounds: ${missingSounds.length}`);
    if (missingSounds.length) console.log('Missing sounds:', missingSounds.join(', '));

    if (mapMpq) mapMpq.close();
    for (const a of archives) a.mpq.close();
})();
