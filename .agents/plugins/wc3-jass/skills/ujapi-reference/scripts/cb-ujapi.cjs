#!/usr/bin/env node
/**
 * cb-ujapi.cjs — Fast lookup of UjAPI natives, constants, and types in local common.j.
 * Usage:
 *   node cb-ujapi.cjs native <pattern> [--limit N]
 *   node cb-ujapi.cjs const <pattern> [--limit N]
 *   node cb-ujapi.cjs type <pattern> [--limit N]
 *   node cb-ujapi.cjs search <pattern> [--limit N]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { resolveEnv } = require(path.join(__dirname, '..', '..', 'choice-battle-toolkit', 'scripts', '_env.cjs'));

function parseArgs(argv) {
  const positional = [];
  let limit = 40;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--limit' && i + 1 < argv.length) {
      const n = parseInt(argv[++i], 10);
      if (Number.isFinite(n) && n > 0) limit = n;
    } else {
      positional.push(argv[i]);
    }
  }
  return { mode: (positional[0] || '').toLowerCase(), pattern: positional.slice(1).join(' '), limit };
}

function makeMatcher(pattern) {
  if (!pattern) return () => true;
  try {
    const re = new RegExp(pattern, 'i');
    return (s) => re.test(s);
  } catch (_) {
    const low = pattern.toLowerCase();
    return (s) => s.toLowerCase().includes(low);
  }
}

function main() {
  const { mode, pattern, limit } = parseArgs(process.argv.slice(2));
  if (!['native', 'const', 'type', 'search'].includes(mode) || !pattern) {
    console.error('Usage: node cb-ujapi.cjs <native|const|type|search> <pattern> [--limit N]');
    process.exit(1);
  }

  const env = resolveEnv();
  if (!env.commonJ || !fs.existsSync(env.commonJ)) {
    console.error('common.j not found via _env.cjs (set CB_COMMON_J if needed).');
    process.exit(1);
  }

  const lines = fs.readFileSync(env.commonJ, 'utf8').split(/\r?\n/);
  const match = makeMatcher(pattern);
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;

    if (mode === 'native') {
      if (!/^(?:constant\s+)?native\s+/.test(trimmed)) continue;
    } else if (mode === 'const') {
      if (!/^constant\s+(?!native\b)/.test(trimmed)) continue;
    } else if (mode === 'type') {
      if (!/^type\s+/.test(trimmed)) continue;
    }

    if (match(trimmed)) {
      results.push({ line: i + 1, text: trimmed });
    }
  }

  console.log(`common.j: ${env.commonJ} (${results.length} match${results.length === 1 ? '' : 'es'})`);
  const shown = results.slice(0, limit);
  for (const r of shown) {
    console.log(`${r.line}: ${r.text}`);
  }
  if (results.length > limit) {
    console.log(`... truncated ${results.length - limit} more (pass --limit ${results.length} to see all)`);
  }
}

main();
