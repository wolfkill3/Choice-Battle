'use strict';

const fs = require('node:fs');
const path = require('node:path');

const [reader, destination, ...packs] = process.argv.slice(2);
if (!packs.length) throw new Error('Pass the MPQ reader, destination, and MIX packs in highest-first order.');
const {MPQ} = require(path.resolve(reader));
const root = path.resolve(destination);
fs.mkdirSync(root, {recursive: false});

const seen = new Set();
const files = ['pack\tbytes\tpath'];
const errors = [];
for (const pack of packs) {
    const archive = MPQ.open(pack);
    try {
        const list = archive.read('(listfile)');
        if (!list) throw new Error('Missing listfile: ' + pack);
        for (const entry of list.toString().split(/\r?\n/).filter(Boolean)) {
            if (entry.startsWith('(') && entry.endsWith(')')) continue;
            const parts = entry.split(/[\\/]/);
            const key = parts.join('\\').toLowerCase();
            if (seen.has(key)) continue;
            if (parts.some(part => !part || /^\.{1,2}$|[<>:"|?*\x00-\x1f]|[ .]$|^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) {
                errors.push([path.basename(pack), entry, 'Unsupported Windows asset path']);
                continue;
            }
            try {
                const bytes = archive.read(entry);
                if (!bytes) throw new Error('Missing archive entry');
                const target = path.join(root, ...parts);
                fs.mkdirSync(path.dirname(target), {recursive: true});
                fs.writeFileSync(target, bytes, {flag: 'wx'});
                files.push([path.basename(pack), bytes.length, parts.join('\\')].join('\t'));
                seen.add(key);
            } catch (error) {
                errors.push([path.basename(pack), entry, error.message]);
            }
        }
    } finally {
        archive.close();
    }
}
fs.writeFileSync(root + '-manifest.tsv', files.join('\n') + '\n');
if (errors.length) {
    fs.writeFileSync(root + '-errors.tsv', errors.map(row => row.join('\t')).join('\n') + '\n');
    process.exitCode = 1;
}
console.log(seen.size + ' unique assets extracted. ' + errors.length + ' read or path errors.');
