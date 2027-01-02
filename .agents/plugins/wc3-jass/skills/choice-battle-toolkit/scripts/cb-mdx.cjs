'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const files = process.argv.slice(2);
if (!files.length) {
  console.log('Usage: node cb-mdx.cjs <file1.mdx> [file2.mdx ...]');
  process.exit(1);
}

function findModel(f) {
  if (fs.existsSync(f)) return f;
  const rel = f.replace(/\\/g, '/');
  for (const d of env.modelDirs) {
    const p = path.join(d, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function hasLocalTex(t) {
  const rel = t.replace(/\\/g, '/');
  for (const d of env.modelDirs) if (fs.existsSync(path.join(d, rel))) return true;
  return false;
}

for (const f of files) {
  const full = findModel(f);
  if (!full) { console.log(JSON.stringify({ file: f, found: false })); continue; }
  const buf = fs.readFileSync(full);
  const seqs = [], localTex = [], otherTex = [], billboards = [];
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], verts = 0, bones = 0;
  let off = 4;
  while (off + 8 <= buf.length) {
    const tag = buf.slice(off, off + 4).toString('ascii');
    const sz = buf.readUInt32LE(off + 4);
    if (tag === 'SEQS') {
      for (let p = off + 8; p + 132 <= off + 8 + sz; p += 132) {
        const name = buf.slice(p, p + 80).toString('utf8').replace(/\0.*$/, '');
        seqs.push(`${name}(${buf.readUInt32LE(p + 80)}..${buf.readUInt32LE(p + 84)})`);
      }
    } else if (tag === 'TEXS') {
      for (let i = 0; i < Math.floor(sz / 268); i++) {
        const o = off + 8 + i * 268;
        if (buf.readUInt32LE(o) !== 0) continue;
        const name = buf.slice(o + 4, o + 264).toString('utf8').replace(/\0.*$/, '');
        if (!name) continue;
        (hasLocalTex(name) ? localTex : otherTex).push(name);
      }
    } else if (tag === 'GEOS') {
      let p = off + 8, end = off + 8 + sz;
      while (p + 4 <= end) {
        const gsz = buf.readUInt32LE(p);
        const gbuf = buf.slice(p + 4, p + gsz);
        const vi = gbuf.indexOf('VRTX');
        if (vi >= 0) {
          const cnt = gbuf.readUInt32LE(vi + 4);
          verts += cnt;
          for (let i = 0; i < cnt; i++) {
            for (let a = 0; a < 3; a++) {
              const v = gbuf.readFloatLE(vi + 8 + i * 12 + a * 4);
              if (v < mn[a]) mn[a] = v;
              if (v > mx[a]) mx[a] = v;
            }
          }
        }
        p += gsz;
      }
    } else if (tag === 'BONE' || tag === 'HELP') {
      let p = off + 8, end = off + 8 + sz;
      while (p + 96 <= end) {
        const nsz = buf.readUInt32LE(p);
        const name = buf.slice(p + 4, p + 84).toString('utf8').replace(/\0.*$/, '');
        const flags = buf.readUInt32LE(p + 92);
        bones++;
        if (flags & 0x78) billboards.push(`${name}(0x${flags.toString(16)})`);
        p += nsz + (tag === 'BONE' ? 8 : 0);
      }
    }
    off += 8 + sz;
  }
  console.log(JSON.stringify({
    file: f,
    path: full,
    size: buf.length,
    verts,
    bones,
    bbox: verts ? { X: [+mn[0].toFixed(1), +mx[0].toFixed(1)], Y: [+mn[1].toFixed(1), +mx[1].toFixed(1)], Z: [+mn[2].toFixed(1), +mx[2].toFixed(1)] } : null,
    seqs: seqs.slice(0, 12),
    billboards: billboards.slice(0, 10),
    localTex,
    mpqOrMissingTex: otherTex
  }, null, 2));
}
