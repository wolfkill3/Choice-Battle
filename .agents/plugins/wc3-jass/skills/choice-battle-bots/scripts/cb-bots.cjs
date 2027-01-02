#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const MAP_PATH = path.join(ROOT, 'map', 'war3map.j');
const UNIT_PATH = path.join(ROOT, 'table', 'unit.ini');
const ABIL_PATH = path.join(ROOT, 'table', 'ability.ini');

const IGNORE_ABILS = new Set([
  'Ault', 'AInv', 'A07E', 'A07D', 'A1EA', 'A1EB', 'Wome',
  'AT01', 'AT02', 'AT03', 'AT04', 'AT05', 'AT06', 'AT07',
  'AT08', 'AT09', 'AT10', 'AT11', 'AT12', 'AT13', 'AT14', 'AT15'
]);

function readFile(p) {
  return fs.readFileSync(p, 'utf8');
}

function parseIniSections(text) {
  const map = new Map();
  const re = /^\[([A-Za-z0-9]{4})\]/gm;
  const hits = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    hits.push({ id: m[1], index: m.index });
  }
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].index;
    const end = i + 1 < hits.length ? hits[i + 1].index : text.length;
    map.set(hits[i].id, text.slice(start, end));
  }
  return map;
}

function getField(sec, key) {
  if (!sec) return '';
  const m = sec.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, 'm'));
  if (!m) return '';
  return m[1].trim().replace(/^"|"$/g, '');
}

function parseFirstNum(val) {
  if (!val) return null;
  const m = val.match(/-?[0-9]+(?:\.[0-9]+)?/);
  return m ? Number(m[0]) : null;
}

function parseBotContext(jText) {
  const lines = jText.split(/\r?\n/);
  const poolCountM = jText.match(/constant integer BOT_PoolCount\s*=\s*(\d+)/);
  const poolCount = poolCountM ? Number(poolCountM[1]) : 0;

  const pool = new Map();
  const names = new Map();
  const heroSlots = new Map();
  const finishers = new Map();
  const supportFlag = new Map();
  const abilMode = new Map();
  const abilRange = new Map();
  const shOrd = new Map();
  const sgGuides = new Map();
  const sgCanon = new Map();
  const tavRoles = new Map();
  const roster = new Set();

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    if ((m = l.match(/set BOT_Pool\[(\d+)\]\s*=\s*'([^']+)'/))) {
      pool.set(Number(m[1]), m[2]);
    } else if ((m = l.match(/SaveStr\(BOT_DB,'([^']+)',30,"([^"]*)"\)/))) {
      names.set(m[1], m[2]);
    } else if ((m = l.match(/SaveInteger\(BOT_DB,'([^']+)',([0-7]),'([^']+)'\)/))) {
      if (!heroSlots.has(m[1])) heroSlots.set(m[1], new Map());
      heroSlots.get(m[1]).set(Number(m[2]), m[3]);
    } else if ((m = l.match(/SaveInteger\(BOT_DB,'([^']+)',(40|41),'([^']+)'\)/))) {
      if (!finishers.has(m[1])) finishers.set(m[1], {});
      finishers.get(m[1])[m[2]] = m[3];
    } else if ((m = l.match(/SaveBoolean\(BOT_DB,'([^']+)',51,(true|false)\)/))) {
      supportFlag.set(m[1], m[2] === 'true');
    } else if ((m = l.match(/SaveInteger\(BOT_DB,'([^']+)',0,(\d+)\)/))) {
      abilMode.set(m[1], Number(m[2]));
    } else if ((m = l.match(/SaveReal\(BOT_DB,'([^']+)',1,([0-9.]+)\)/))) {
      abilRange.set(m[1], Number(m[2]));
    } else if ((m = l.match(/SaveStr\(HH,SH_AbOrd,'([^']+)','?"?([^'")]+)"?'?\)/))) {
      shOrd.set(m[1], m[2]);
    } else if ((m = l.match(/SaveStr\(SG_DB,'([^']+)',(0|1),"([^"]*)"\)/))) {
      if (!sgGuides.has(m[1])) sgGuides.set(m[1], []);
      sgGuides.get(m[1]).push(Number(m[2]));
    } else if ((m = l.match(/SaveInteger\(SG_DB,-2,'([^']+)','([^']+)'\)/))) {
      sgCanon.set(m[1], m[2]);
    } else if ((m = l.match(/TavRole_Set\('([^']+)',(\d+)\)/))) {
      tavRoles.set(m[1], Number(m[2]));
    } else if ((m = l.match(/^\s*set udg_RH\[\d+\]\s*=\s*'([^']+)'/))) {
      roster.add(m[1]);
    }
  }

  const botStartIdx = lines.findIndex(l => l.startsWith('function BOT_Data '));
  const botText = botStartIdx >= 0 ? lines.slice(botStartIdx).join('\n') : '';

  const hooksFor = hid => {
    let curFn = '';
    const found = new Set();
    for (let i = Math.max(0, botStartIdx); i < lines.length; i++) {
      const l = lines[i];
      const fm = l.match(/^function (BOT_\w+)/);
      if (fm) curFn = fm[1];
      if (l.includes(`'${hid}'`)) {
        if (/Combo$/.test(curFn) && curFn !== 'BOT_Combo') found.add(curFn.replace('BOT_', ''));
        else if (curFn === 'BOT_Form') found.add('Form');
        else if (curFn === 'BOT_Escape') found.add('Escape');
        else if (curFn === 'BOT_Support') found.add('Support');
        else if (curFn === 'BOT_Extras') found.add('Extras');
        else if (curFn === 'BOT_HakuMirror') found.add('HakuMirror');
        else if (curFn === 'BOT_Lucci') found.add('Lucci');
        else if (curFn === 'BOT_Sinon') found.add('Sinon');
        else if (curFn === 'BOT_GokuderaBurst') found.add('GokuderaBurst');
        else if (curFn === 'BOT_AlbedoArmor') found.add('AlbedoArmor');
        else if (curFn === 'BOT_LuffyTactics') found.add('LuffyTactics');
        else if (curFn === 'BOT_OrihimeLastResort') found.add('OrihimeLastResort');
      }
    }
    return [...found];
  };

  return {
    lines, botStartIdx, botText, poolCount, pool, names, heroSlots,
    finishers, supportFlag, abilMode, abilRange, shOrd, sgGuides, sgCanon, tavRoles, roster, hooksFor
  };
}

function classifyAbility(aid, asec, ctx) {
  const parent = getField(asec, '_parent');
  const hk = getField(asec, 'Hotkey') || '';
  const name = getField(asec, 'Name');
  const targs = getField(asec, 'targs').toLowerCase();
  const tip = (getField(asec, 'Ubertip') + ' ' + asec).toLowerCase();
  const db = parseFirstNum(getField(asec, 'DataB'));
  const rng = parseFirstNum(getField(asec, 'Rng'));
  const cool = parseFirstNum(getField(asec, 'Cool'));
  const cost = parseFirstNum(getField(asec, 'Cost'));
  const ord = ctx.shOrd.get(aid) || '';

  const notes = [];
  let mode = db !== null && (db === 0 || db === 1 || db === 2) ? db : 0;
  let range = rng !== null && rng > 0 ? rng : 700;

  if (parent === 'AIx4' || !hk || !ord) {
    return { aid, hk, name, castable: false, mode: 3, range: 0, notes: [!ord ? 'passive/no SH_AbOrd' : 'passive'] };
  }

  if (targs && (targs.includes('allies') || targs.includes('friend') || targs.includes('notself')) && !targs.includes('enemy')) {
    mode = 3;
    notes.push('ally/self-only -> handle in BOT_Support/BOT_Extras');
  }
  if (/channeling|поддерживаем|потоков/i.test(tip)) {
    notes.push('channeling -> preserve order in BOT_Think if needed');
  }
  if (mode === 0 && ((cool !== null && cool <= 3) || (cost === 0 && cool !== null && cool > 0))) {
    mode = 3;
    notes.push('toggle/form -> handle in BOT_Form');
  }
  if (rng !== null && rng >= 9999) {
    range = mode === 0 ? 750 : 1400;
    notes.push(`global/99999 Rng -> capped to ${range}.`);
  } else if (rng !== null && rng > 0) {
    range = Math.max(150, rng > 250 ? rng - 40 : rng);
  } else if (mode === 0) {
    range = 650;
  }

  return { aid, hk, name, castable: true, mode, range, notes };
}

function cmdList() {
  const ctx = parseBotContext(readFile(MAP_PATH));
  const units = parseIniSections(readFile(UNIT_PATH));
  console.log(`BOT_PoolCount = ${ctx.poolCount} (entries: ${ctx.pool.size})\n`);
  console.log('Idx | Hero | Name                 | Sup | Role | Hooks');
  console.log('----+------+----------------------+-----+------+-----------------------------');
  for (let i = 0; i < ctx.poolCount; i++) {
    const hid = ctx.pool.get(i) || '????';
    const name = (ctx.names.get(hid) || getField(units.get(hid), 'Name') || '?').slice(0, 20).padEnd(20);
    const sup = ctx.supportFlag.get(hid) ? 'yes' : 'no ';
    const mask = ctx.tavRoles.get(hid) || 0;
    const role = (mask & 512) ? 'tank' : ((mask & 64) ? 'supp' : 'core');
    const hooks = ctx.hooksFor(hid).join(', ') || '-';
    console.log(`${String(i).padStart(3)} | ${hid} | ${name} | ${sup} | ${role} | ${hooks}`);
  }
}

function cmdInspect(hid) {
  if (!hid) {
    console.error('Usage: cb-bots.cjs inspect <HeroId>');
    process.exit(1);
  }
  const ctx = parseBotContext(readFile(MAP_PATH));
  const units = parseIniSections(readFile(UNIT_PATH));
  const abils = parseIniSections(readFile(ABIL_PATH));
  const usec = units.get(hid);
  if (!usec) {
    console.error(`Hero [${hid}] not found in table/unit.ini`);
    process.exit(1);
  }
  const hName = getField(usec, 'Name');
  const primary = getField(usec, 'Primary') || '?';
  const roleMask = ctx.tavRoles.get(hid);
  const guides = ctx.sgGuides.get(hid) || [];
  const heroAbils = getField(usec, 'heroAbilList').split(',').filter(Boolean);
  const extraAbils = getField(usec, 'abilList').split(',').filter(a => a && !IGNORE_ABILS.has(a));

  console.log(`Hero: ${hid} — ${hName} (${primary})`);
  console.log(`TavRole_Set: ${roleMask !== undefined ? roleMask : 'MISSING'} | SG_DB presets: [${guides.join(',') || 'NONE'}]`);
  let inPoolIdx = -1;
  for (const [k, v] of ctx.pool.entries()) if (v === hid) inPoolIdx = k;
  console.log(`In BOT_Pool: ${inPoolIdx >= 0 ? `yes (BOT_Pool[${inPoolIdx}])` : 'NO'}`);

  const printAbil = (aid, kind) => {
    const asec = abils.get(aid);
    if (!asec) {
      console.log(`  [${kind}] ${aid} — NOT FOUND in table/ability.ini`);
      return;
    }
    const parent = getField(asec, '_parent');
    const hk = getField(asec, 'Hotkey') || '-';
    const name = getField(asec, 'Name');
    const db = getField(asec, 'DataB') || '-';
    const rng = getField(asec, 'Rng') || '-';
    const cool = getField(asec, 'Cool') || '-';
    const cost = getField(asec, 'Cost') || '-';
    const targs = getField(asec, 'targs') || 'default';
    const ord = ctx.shOrd.get(aid) || 'NO_ORD';
    const bMode = ctx.abilMode.has(aid) ? ctx.abilMode.get(aid) : '-';
    const bRng = ctx.abilRange.has(aid) ? ctx.abilRange.get(aid) : '-';
    console.log(`  [${kind}] ${aid} (${hk}) "${name}" | _parent=${parent} DataB=${db} Rng=${rng} Cool=${cool} Cost=${cost} | targs=${targs} | SH_AbOrd=${ord} | BOT_DB(mode=${bMode},rng=${bRng})`);
  };

  console.log('\nHero Abilities (heroAbilList -> should map to slots 0..4):');
  heroAbils.forEach(a => printAbil(a, 'HERO'));
  console.log('\nExtra Abilities (abilList excluding standard system abilities):');
  extraAbils.forEach(a => printAbil(a, 'EXTR'));

  console.log('\nBOT_* references in map/war3map.j:');
  let refs = 0;
  for (let i = Math.max(0, ctx.botStartIdx); i < ctx.lines.length; i++) {
    if (ctx.lines[i].includes(`'${hid}'`)) {
      console.log(`  L${i + 1}: ${ctx.lines[i].trim()}`);
      refs++;
    }
  }
  if (!refs) console.log('  (none)');
}

function cmdCandidates() {
  const ctx = parseBotContext(readFile(MAP_PATH));
  const units = parseIniSections(readFile(UNIT_PATH));
  const abils = parseIniSections(readFile(ABIL_PATH));
  const inPool = new Set(ctx.pool.values());

  const rows = [];
  for (const hid of ctx.roster) {
    if (inPool.has(hid)) continue;
    const canon = ctx.sgCanon.get(hid);
    if (canon && canon !== hid) continue;
    const usec = units.get(hid);
    if (!usec) continue;
    const hlist = getField(usec, 'heroAbilList').split(',').filter(Boolean);
    if (hlist.length < 4) continue;
    const exlist = getField(usec, 'abilList').split(',').filter(a => a && !IGNORE_ABILS.has(a));
    const all = [...hlist, ...exlist];
    let missingOrd = 0;
    let special = 0;
    for (const a of all) {
      const asec = abils.get(a);
      if (!asec) continue;
      const info = classifyAbility(a, asec, ctx);
      if (info.castable && !ctx.shOrd.has(a)) missingOrd++;
      if (info.notes.length > 0 && info.castable) special++;
    }
    const hasGuide = ctx.sgGuides.has(hid);
    const mask = ctx.tavRoles.get(hid) || 0;
    const role = (mask & 64) ? 'supp' : ((mask & 512) ? 'tank' : 'core');
    rows.push({
      hid,
      name: getField(usec, 'Name'),
      role,
      hasGuide,
      missingOrd,
      special,
      score: (hasGuide ? 0 : 100) + missingOrd * 20 + special
    });
  }

  rows.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  console.log(`Available canonical heroes not in BOT_Pool: ${rows.length}\n`);
  console.log('Hero | Name                 | Role | Guide | Spec | Notes');
  console.log('-----+----------------------+------+-------+------+------------------------');
  for (const r of rows.slice(0, 35)) {
    const tag = r.special === 0 ? 'plug-and-play' : `${r.special} custom hook(s)`;
    console.log(`${r.hid} | ${r.name.slice(0, 20).padEnd(20)} | ${r.role} | ${r.hasGuide ? 'yes  ' : 'NO   '} | ${String(r.special).padStart(4)} | ${tag}`);
  }
}

function cmdAdd(hid, flags) {
  if (!hid) {
    console.error('Usage: cb-bots.cjs add <HeroId> [--apply] [--support|--no-support]');
    process.exit(1);
  }
  const apply = flags.includes('--apply');
  const raw = readFile(MAP_PATH);
  const hasBom = raw.charCodeAt(0) === 0xFEFF;
  const crlf = raw.includes('\r\n');
  const jText = hasBom ? raw.slice(1) : raw;

  const ctx = parseBotContext(jText);
  const units = parseIniSections(readFile(UNIT_PATH));
  const abils = parseIniSections(readFile(ABIL_PATH));

  const usec = units.get(hid);
  if (!usec) {
    console.error(`[ERROR] Hero [${hid}] not found in table/unit.ini`);
    process.exit(1);
  }
  for (const [k, v] of ctx.pool.entries()) {
    if (v === hid) {
      console.error(`[ERROR] ${hid} is already registered at BOT_Pool[${k}]`);
      process.exit(1);
    }
  }
  const canon = ctx.sgCanon.get(hid);
  if (canon && canon !== hid) {
    console.error(`[ERROR] ${hid} is a skin of ${canon}; register canonical hero ${canon} instead.`);
    process.exit(1);
  }

  const hName = getField(usec, 'Name');
  const heroAbils = getField(usec, 'heroAbilList').split(',').filter(Boolean);
  const extraAbils = getField(usec, 'abilList').split(',').filter(a => a && !IGNORE_ABILS.has(a));
  const mask = ctx.tavRoles.get(hid) || 0;
  const isSupport = flags.includes('--support') ? true : (flags.includes('--no-support') ? false : ((mask & 64) !== 0));

  const newIdx = ctx.poolCount;
  const newCount = ctx.poolCount + 1;

  const slotLines = [];
  const warnings = [];
  const allInfos = [];

  heroAbils.slice(0, 5).forEach((aid, idx) => {
    const asec = abils.get(aid);
    if (!asec) return;
    const info = classifyAbility(aid, asec, ctx);
    allInfos.push(info);
    slotLines.push(`call SaveInteger(BOT_DB,'${hid}',${idx},'${aid}')`);
    slotLines.push(`call SaveInteger(BOT_DB,'${aid}',0,${info.mode})`);
    slotLines.push(`call SaveReal(BOT_DB,'${aid}',1,${info.range}.)`);
    if (info.notes.length) warnings.push(`  - ${aid} (${info.hk} "${info.name}"): ${info.notes.join('; ')}`);
  });

  let extraSlot = 5;
  for (const aid of extraAbils) {
    if (extraSlot > 7) break;
    const asec = abils.get(aid);
    if (!asec) continue;
    const info = classifyAbility(aid, asec, ctx);
    if (!info.castable) continue;
    allInfos.push(info);
    slotLines.push(`call SaveInteger(BOT_DB,'${hid}',${extraSlot},'${aid}')`);
    slotLines.push(`call SaveInteger(BOT_DB,'${aid}',0,${info.mode})`);
    slotLines.push(`call SaveReal(BOT_DB,'${aid}',1,${info.range}.)`);
    if (info.notes.length) warnings.push(`  - ${aid} (${info.hk} "${info.name}"): ${info.notes.join('; ')}`);
    extraSlot++;
  }

  const tSpell = allInfos.find(x => x.hk === 'T' && x.castable) || allInfos.find(x => x.castable);
  const rSpell = allInfos.find(x => x.hk === 'R' && x.castable && x !== tSpell) || allInfos.find(x => x.castable && x !== tSpell);

  const dataBlock = [
    `set BOT_Pool[${newIdx}]='${hid}'`,
    `call SaveStr(BOT_DB,'${hid}',30,"${hName}")`,
    ...slotLines
  ];
  const finBlock = [];
  if (tSpell) finBlock.push(`call SaveInteger(BOT_DB,'${hid}',40,'${tSpell.aid}')`);
  if (rSpell) finBlock.push(`call SaveInteger(BOT_DB,'${hid}',41,'${rSpell.aid}')`);
  finBlock.push(`call SaveBoolean(BOT_DB,'${hid}',51,${isSupport ? 'true' : 'false'})`);

  console.log(`=== Bot Scaffold for ${hid} (${hName}) -> BOT_Pool[${newIdx}] ===`);
  console.log(`SG_DB guide: ${ctx.sgGuides.has(hid) ? 'YES' : 'MISSING!'} | TavRole=${mask} | Support(51)=${isSupport}`);
  if (warnings.length) {
    console.log('\nDetected special abilities / recommended hooks:');
    warnings.forEach(w => console.log(w));
  }
  console.log('\n--- Generated JASS (BOT_Data) ---');
  console.log(`constant integer BOT_PoolCount=${newCount}\n`);
  console.log(dataBlock.join('\n'));
  console.log('');
  console.log(finBlock.join('\n'));

  if (!apply) {
    console.log('\n(Dry-run only. Pass --apply to write into map/war3map.j)');
    return;
  }

  const lines = jText.split(/\r?\n/);
  const countIdx = lines.findIndex(l => /^constant integer BOT_PoolCount\s*=/.test(l));
  const prevPoolHero = ctx.pool.get(newIdx - 1);
  let lastPoolBlockEnd = -1;
  let inPrevHero = false;
  for (let i = Math.max(0, ctx.botStartIdx); i < lines.length; i++) {
    if (lines[i].includes(`set BOT_Pool[${newIdx - 1}]='${prevPoolHero}'`)) inPrevHero = true;
    else if (inPrevHero && (lines[i].startsWith('set BOT_Pool[') || lines[i].startsWith('call SaveReal(BOT_DB,\'A0XR\',2'))) {
      lastPoolBlockEnd = i;
      break;
    }
  }
  let finInsertIdx = -1;
  for (let i = Math.max(0, ctx.botStartIdx); i < lines.length; i++) {
    if (lines[i].includes(`call SaveBoolean(BOT_DB,'${prevPoolHero}',51,`)) finInsertIdx = i + 1;
  }
  if (finInsertIdx < 0) {
    for (let i = Math.max(0, ctx.botStartIdx); i < lines.length; i++) {
      if (lines[i].includes(`call SaveInteger(BOT_DB,'${prevPoolHero}',41,`)) finInsertIdx = i + 1;
    }
  }

  if (countIdx < 0 || lastPoolBlockEnd < 0 || finInsertIdx < 0) {
    console.error('[ERROR] Could not locate insertion anchors in map/war3map.j');
    process.exit(1);
  }

  lines[countIdx] = `constant integer BOT_PoolCount=${newCount}`;
  lines.splice(finInsertIdx, 0, ...finBlock);
  lines.splice(lastPoolBlockEnd, 0, ...dataBlock);

  const eol = crlf ? '\r\n' : '\n';
  const out = (hasBom ? '\uFEFF' : '') + lines.join(eol);
  fs.writeFileSync(MAP_PATH, out, 'utf8');
  console.log(`\n[APPLIED] Updated map/war3map.j (BOT_PoolCount=${newCount}).`);
  console.log('Next: run cb-bots.cjs audit and cb-audit.cjs (pjass +shadow +filter).');
}

function cmdAudit() {
  const jText = readFile(MAP_PATH);
  const abilMap = parseIniSections(readFile(ABIL_PATH));
  const ctx = parseBotContext(jText);
  const issues = [];
  for (const [, hid] of ctx.pool) {
    const slots = ctx.heroSlots.get(hid);
    if (!slots || slots.size === 0) {
      issues.push({ hero: hid, kind: 'NO_SLOTS', msg: 'Hero in BOT_Pool has no BOT_DB slots' });
      continue;
    }
    for (const [slot, aid] of slots.entries()) {
      if (!abilMap.has(aid)) {
        issues.push({ hero: hid, slot, aid, kind: 'MISSING_ABIL', msg: 'Ability not found in table/ability.ini' });
      }
    }
  }
  console.log(JSON.stringify({ poolCount: ctx.pool.size, issuesCount: issues.length, issues }, null, 2));
  process.exit(issues.length ? 1 : 0);
}

const args = process.argv.slice(2);
const cmd = args[0];
const rest = args.slice(1);
const nonFlags = rest.filter(a => !a.startsWith('--'));
const flags = rest.filter(a => a.startsWith('--'));

if (cmd === 'list') cmdList();
else if (cmd === 'inspect') cmdInspect(nonFlags[0]);
else if (cmd === 'audit') cmdAudit();
else if (cmd === 'candidates') cmdCandidates();
else if (cmd === 'add' || cmd === 'scaffold') cmdAdd(nonFlags[0], flags);
else {
  console.log('Usage: node cb-bots.cjs <list | audit | candidates | inspect <HeroId> | add <HeroId> [--apply] [--support|--no-support]>');
  process.exit(cmd ? 1 : 0);
}
