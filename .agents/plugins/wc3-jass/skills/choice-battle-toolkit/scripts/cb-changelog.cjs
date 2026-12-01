'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { resolveEnv } = require('./_env.cjs');

const env = resolveEnv();
const arg = process.argv[2] || '20';

const w3i = fs.readFileSync(path.join(env.repoRoot, 'table', 'w3i.ini'), 'utf8');
const ver = (w3i.match(/Choice Battle v(\d+\.\d+(?:\.\d+)*)/) || ['', 'X.Y.Z'])[1];

if (arg === 'list') {
  console.log(`changelogDir: ${env.changelogDir}`);
  const files = fs.existsSync(env.changelogDir)
    ? fs.readdirSync(env.changelogDir).filter(f => /^Changelog_.*\.txt$/i.test(f)).sort()
    : [];
  for (const f of files) console.log(`  ${f}`);
  process.exit(0);
}

if (arg === 'sync') {
  const repoDir = path.join(env.repoRoot, 'changelog');
  const targets = [`Changelog_${ver}_RU.txt`, `Changelog_${ver}_EN.txt`];
  for (const name of targets) {
    const src = path.join(repoDir, name);
    const dst = path.join(env.changelogDir, name);
    if (!fs.existsSync(src)) {
      console.log(`SKIP (missing in repo): ${src}`);
      continue;
    }
    if (path.resolve(src) === path.resolve(dst)) {
      console.log(`SAME: ${dst}`);
      continue;
    }
    fs.copyFileSync(src, dst);
    console.log(`SYNCED: ${src} -> ${dst}`);
  }
  process.exit(0);
}

const isCount = /^\d+$/.test(arg);
const range = isCount ? `-n ${arg}` : `${arg}..HEAD`;

let log = '';
try {
  log = cp.execSync(
    `git -c safe.directory="${env.repoRoot.replace(/\\/g, '/')}" log ${range} --pretty=format:"%h|%s" --name-only`,
    { cwd: env.repoRoot, encoding: 'utf8' }
  );
} catch (e) {
  console.error('Git log failed:', e.message);
  process.exit(1);
}

const general = [], heroes = [], items = [];
const blocks = log.split(/\r?\n\r?\n/).filter(Boolean);
for (const blk of blocks) {
  const lines = blk.split(/\r?\n/).filter(Boolean);
  const [hash, ...rest] = lines[0].split('|');
  const msg = rest.join('|').trim();
  const files = lines.slice(1).join(' ');
  // Skip internal tooling, handoff docs, and mini-technical housekeeping commits
  if (/^\s*(wc3-jass plugin:|Add HANDOFF|choice-battle-toolkit)/i.test(msg)) continue;
  if (/\b(HANDOFF|pjass|BOM|CRLF|safe\.directory|sound bank)\b/i.test(msg)) continue;
  const entry = `- ${msg} (${hash})`;
  const isItem = /table\/(?:en\/)?item\.ini/i.test(files) || /\b(item|ring|sword|armor|tesseract|boots|staff|kaleidostick|ruby|предмет)/i.test(msg);
  const isHero = /\b(homura|hit|haku|mayuri|ishida|madoka|goku|jiren|frieza|tousen|shinji|sabrac|deidara|urahara|iori|might guy|jellal|orihime|dead master|gokudera|ryohei)\b/i.test(msg);
  if (isItem) items.push(entry);
  if (isHero) heroes.push(entry);
  if (!isItem && !isHero) general.push(entry);
}

const alpha = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' });
const out = [
  `# changelogDir: ${env.changelogDir} (use "cb-changelog.cjs sync" to copy Changelog_${ver}_RU/EN.txt there)`,
  '# Rules: A-Z heroes & items; for newly added heroes describe final kit only (no change bullets); omit mini-technical details.',
  '',
  '@here',
  ver
];
for (const g of general) out.push(g);
if (heroes.length) {
  out.push('', '**Heroes**');
  for (const h of heroes.sort(alpha)) out.push(h);
}
if (items.length) {
  out.push('', '**Items**');
  for (const it of items.sort(alpha)) out.push(it);
}
console.log(out.join('\n'));
