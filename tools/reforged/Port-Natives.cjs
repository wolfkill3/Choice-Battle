'use strict';

const fs = require('node:fs');
const path = require('node:path');

const [sourcePath, ujHeaderPath, reforgedHeaderPath, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node Port-Natives.cjs <map.j> <UjAPI Common.j> <Reforged Common.j> <output folder>');

function readNatives(filename) {
    const declarations = fs.readFileSync(filename, 'utf8')
        .matchAll(/^[ \t]*(?:constant )?native\s+(\w+)\s+takes\s+([^\r\n]+?)\s+returns\s+(\w+)/gm);
    return new Map([...declarations].map(([, name, argumentsText, returns]) => {
        const types = argumentsText.split(',').map(parameter => parameter.trim().split(/\s+/)[0]);
        return [name, [...types, returns].join(' ')];
    }));
}

const uj = readNatives(ujHeaderPath);
const reforged = readNatives(reforgedHeaderPath);
const source = fs.readFileSync(sourcePath, 'utf8');
const aliases = new Map();

function alias(oldName, newName) {
    if (!uj.has(oldName) || !reforged.has(newName) || uj.get(oldName) !== reforged.get(newName)) {
        throw new Error('Header signature mismatch: ' + oldName + ' -> ' + newName);
    }
    if (aliases.has(oldName)) throw new Error('Duplicate migration for ' + oldName);
    aliases.set(oldName, newName);
}

const direct = [
    'CreateFrame CreateFrameByType DestroyFrame GetFrameByName GetOriginFrame',
    'GetTriggerFrame HideOriginFrames LoadTOCFile TriggerRegisterFrameEvent',
    'SendSyncData TriggerRegisterPlayerSyncEvent GetTriggerSyncData GetTriggerSyncPrefix',
    'TriggerRegisterPlayerKeyEvent GetTriggerPlayerKey GetTriggerPlayerMouseButton',
    'GetLocale GetUnitAbility GetUnitAbilityByIndex SetEventDamage GetEventDamageType',
    'GetEventAttackType GetEventIsAttack IsUnitInvulnerable GetUnitZ',
    'GetItemAbilityByIndex IsKeyPressed UnitForceStopOrder',
    'SetSpecialEffectScale GetSpecialEffectScale SetSpecialEffectMatrixScale',
    'SetSpecialEffectX SetSpecialEffectY SetSpecialEffectZ SetSpecialEffectAlpha',
    'SetSpecialEffectTimeScale SetSpecialEffectAnimation',
].join(' ').split(' ');
for (const name of direct) alias(name, 'Blz' + name);

for (const [oldName, newName] of Object.entries({
    AddFrameText: 'BlzFrameAddText',
    ClearFrameAllPoints: 'BlzFrameClearAllPoints',
    ClickFrame: 'BlzFrameClick',
    ConvertColour: 'BlzConvertColor',
    GetFrameName: 'BlzFrameGetName',
    GetAbilityTypeId: 'BlzGetAbilityId',
    GetFrameChild: 'BlzFrameGetChild',
    GetFrameChildrenCount: 'BlzFrameGetChildrenCount',
    GetFrameHeight: 'BlzFrameGetHeight',
    GetFrameParent: 'BlzFrameGetParent',
    GetFrameText: 'BlzFrameGetText',
    GetFrameValue: 'BlzFrameGetValue',
    GetFrameWidth: 'BlzFrameGetWidth',
    GetUnitBaseDamageByIndex: 'BlzGetUnitBaseDamage',
    GetTriggerSyncPlayer: 'GetTriggerPlayer',
    GetTriggerPlayerMouseWorldX: 'BlzGetTriggerPlayerMouseX',
    GetTriggerPlayerMouseWorldY: 'BlzGetTriggerPlayerMouseY',
    GetMouseScreenPixelX: 'BlzGetMouseScreenPosX',
    GetMouseScreenPixelY: 'BlzGetMouseScreenPosY',
    GetWindowWidth: 'BlzGetLocalClientWidth',
    GetWindowHeight: 'BlzGetLocalClientHeight',
    IsFrameVisible: 'BlzFrameIsVisible',
    IsMouseKeyPressed: 'BlzIsMouseButtonPressed',
    SetFrameAbsolutePoint: 'BlzFrameSetAbsPoint',
    SetFrameAlpha: 'BlzFrameSetAlpha',
    SetFrameEnabled: 'BlzFrameSetEnable',
    SetFrameFont: 'BlzFrameSetFont',
    SetFrameModel: 'BlzFrameSetModel',
    SetFrameParent: 'BlzFrameSetParent',
    SetFramePriority: 'BlzFrameSetLevel',
    SetFrameRelativePoint: 'BlzFrameSetPoint',
    SetFrameScale: 'BlzFrameSetScale',
    SetFrameSize: 'BlzFrameSetSize',
    SetFrameText: 'BlzFrameSetText',
    SetFrameTextAlignment: 'BlzFrameSetTextAlignment',
    SetFrameTextColour: 'BlzFrameSetTextColor',
    SetFrameTooltip: 'BlzFrameSetTooltip',
    SetFrameValue: 'BlzFrameSetValue',
    SetSpecialEffectPositionWithZ: 'BlzSetSpecialEffectPosition',
    SetSpecialEffectPositionLoc: 'BlzSetSpecialEffectPositionLoc',
    SetUnitFacingInstant: 'BlzSetUnitFacingEx',
    ShowFrame: 'BlzFrameSetVisible',
})) alias(oldName, newName);

const forwarded = [
    ['DisableUnitAbility', 'BlzUnitDisableAbility', 'unit whichUnit, integer id, boolean hideUI, boolean disabled', 'whichUnit, id, disabled, hideUI'],
    ['SetSpecialEffectYaw', 'BlzSetSpecialEffectYaw', 'effect visual, real yaw', 'visual, yaw*bj_DEGTORAD'],
    ['SetSpecialEffectPitch', 'BlzSetSpecialEffectPitch', 'effect visual, real pitch', 'visual, pitch*bj_DEGTORAD'],
    ['SetSpecialEffectRoll', 'BlzSetSpecialEffectRoll', 'effect visual, real roll', 'visual, roll*bj_DEGTORAD'],
    ['SetSpecialEffectOrientation', 'BlzSetSpecialEffectOrientation', 'effect visual, real yaw, real pitch, real roll', 'visual, yaw*bj_DEGTORAD, pitch*bj_DEGTORAD, roll*bj_DEGTORAD'],
];
const adapters = new Map(forwarded.map(([oldName, newName, parameters, args]) => [
    oldName, ['function ChoiceRF_' + oldName + ' takes ' + parameters + ' returns nothing',
        '    call ' + newName + '(' + args + ')', 'endfunction', ''].join('\n'),
]));
for (const [oldName, newName] of forwarded) {
    alias(oldName, newName);
}

function adapter(name, signature, parameters, body) {
    if (uj.get(name) !== signature) throw new Error('UjAPI signature mismatch: ' + name);
    const returns = signature.split(' ').at(-1);
    adapters.set(name, ['function ChoiceRF_' + name + ' takes ' + parameters + ' returns ' + returns,
        ...body.map(line => '    ' + line), 'endfunction', ''].join('\n'));
}

adapter('GetUnitMaxLife', 'unit real', 'unit whichUnit', [
    'return GetUnitState(whichUnit, UNIT_STATE_MAX_LIFE)',
]);
adapter('GetUnitMaxMana', 'unit real', 'unit whichUnit', [
    'return GetUnitState(whichUnit, UNIT_STATE_MAX_MANA)',
]);
adapter('IsUnitAlive', 'unit boolean', 'unit whichUnit', [
    'return whichUnit != null and GetUnitTypeId(whichUnit) != 0 and not IsUnitType(whichUnit, UNIT_TYPE_DEAD)',
]);
adapter('SetUnitBaseDamageByIndex', 'unit integer integer nothing', 'unit whichUnit, integer weaponIndex, integer baseDamage', [
    'call BlzSetUnitBaseDamage(whichUnit, baseDamage, weaponIndex)',
]);
adapter('SetSpecialEffectVertexColour', 'effect integer integer integer integer nothing', 'effect visual, integer red, integer green, integer blue, integer alpha', [
    'call BlzSetSpecialEffectColor(visual, red, green, blue)',
    'call BlzSetSpecialEffectAlpha(visual, alpha)',
]);

const printable = Array.from({length: 95}, (_, index) => String.fromCharCode(index + 32)).join('');
const alphabet = JSON.stringify(printable);
adapter('IntToChar', 'integer string', 'integer value', [
    'if value < 32 or value > 126 then',
    '    return ""',
    'endif',
    'return SubString(' + alphabet + ', value - 32, value - 31)',
]);
adapter('String2Id', 'string integer', 'string rawcode', [
    'local string alphabet = ' + alphabet,
    'local integer result = 0',
    'local integer offset = 0',
    'local integer index',
    'local string character',
    'if StringLength(rawcode) != 4 then',
    '    return 0',
    'endif',
    'loop',
    '    exitwhen offset == 4',
    '    set character = SubString(rawcode, offset, offset+1)',
    '    set index = 0',
    '    loop',
    '        exitwhen index == 95 or character == SubString(alphabet, index, index+1)',
    '        set index = index+1',
    '    endloop',
    '    if index == 95 then',
    '        return 0',
    '    endif',
    '    set result = result*256 + index+32',
    '    set offset = offset+1',
    'endloop',
    'return result',
]);
for (const name of adapters.keys()) aliases.set(name, 'ChoiceRF_' + name);

const ui = fs.readFileSync(path.join(__dirname, 'Reforged-UI.j'), 'utf8');
for (const name of ['GetFrameContext', 'GetFrameTexture', 'SetFrameTexture', 'SetFrameColourEx', 'SetFrameGridSize',
    'SetFrameGridFrame', 'GetMouseWorldX', 'GetMouseWorldY']) {
    if (!uj.has(name)) throw new Error('Missing UjAPI declaration: ' + name);
    aliases.set(name, 'ChoiceRF_' + name);
}
const uiCalls = new Map([
    ['BlzCreateFrameByType', 'ChoiceRF_CreateFrameByType'],
    ['CreateFrameByType', 'ChoiceRF_CreateFrameByType'],
    ['BlzGetFrameByName', 'ChoiceRF_GetFrameByName'],
    ['GetFrameByName', 'ChoiceRF_GetFrameByName'],
]);

const rewritten = new Map();
const unresolved = new Map();
const declared = new Set([...source.matchAll(/^[ \t]*(?:function|native)\s+(\w+)\s+takes\b/gm)].map(match => match[1]));
function track(counts, name) {
    counts.set(name, (counts.get(name) || 0) + 1);
}

// These fields have stock accessors by rawcode. Other object data stays in
// the audit until it can be read without creating or mutating a unit.
const rawcodeFields = new Map([
    ['ABILITY_SF_NAME', 'GetObjectName'],
    ['ABILITY_SF_ICON_NORMAL', 'BlzGetAbilityIcon'],
    ['ABILITY_SF_ICON_ACTIVATED', 'BlzGetAbilityActivatedIcon'],
]);
const rawcodeReads = 'GetAbilityBaseStringFieldById';
if (uj.get(rawcodeReads) !== 'integer abilitystringfield string' ||
    [...rawcodeFields.values()].some(name => reforged.get(name) !== 'integer string')) {
    throw new Error('Rawcode accessor signature mismatch');
}

function rawcodeReadAt(text, offset) {
    const opening = /^\s*\(/.exec(text.slice(offset, offset + 32));
    if (!opening) return null;
    let depth = 1;
    let separator = -1;
    for (let pos = offset + opening[0].length; pos < text.length; pos++) {
        const char = text[pos];
        if (char === '"' || char === "'") {
            const quote = char;
            while (++pos < text.length && text[pos] !== quote) {
                if (text[pos] === '\\') pos++;
                if (text[pos] === '\r' || text[pos] === '\n') return null;
            }
        } else if (char === '(') {
            depth++;
        } else if (char === ')' && --depth === 0) {
            if (separator < 0) return null;
            const field = text.slice(separator + 1, pos).trim();
            const native = rawcodeFields.get(field);
            return native ? {native, start: separator, end: pos} : null;
        } else if (char === ',' && depth === 1) {
            if (separator !== -1) return null;
            separator = pos;
        } else if (char === '\r' || char === '\n') {
            return null;
        }
    }
    return null;
}

const fieldEdits = [];
const rawcodeConverted = new Map();
// Keep model filenames, localization text, rawcodes, and comments intact.
const replacements = [];
for (const match of source.matchAll(/\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'[^'\r\n]*'|[A-Za-z_][A-Za-z0-9_]*/g)) {
    const [token] = match;
    const offset = match.index;
    const uiCall = uiCalls.get(token);
    if ((!uiCall && (!uj.has(token) || reforged.has(token))) || declared.has(token)) continue;
    const suffix = source.slice(offset + token.length, offset + token.length + 32);
    const prefix = source.slice(Math.max(0, offset - 16), offset);
    if (!/^\s*\(/.test(suffix) && !/\bfunction[ \t]+$/.test(prefix)) continue;
    if (token === rawcodeReads) {
        const edit = rawcodeReadAt(source, offset + token.length);
        if (edit) {
            fieldEdits.push({start: edit.start, end: edit.end, replacement: ''});
            replacements.push({start: offset, end: offset + token.length, replacement: edit.native});
            track(rawcodeConverted, edit.native);
            continue;
        }
    }
    if (token === 'GetUnitSelected' && /^\(GetLocalPlayer\(\)\)/.test(suffix)) {
        track(rewritten, 'GetUnitSelected (local)');
        replacements.push({start: offset, end: offset + token.length, replacement: 'ChoiceRF_GetLocalSelected'});
        continue;
    }
    const replacement = uiCall || aliases.get(token);
    if (!replacement) {
        track(unresolved, token);
        continue;
    }
    track(rewritten, token);
    replacements.push({start: offset, end: offset + token.length, replacement});
}
const fragments = [];
let cursor = 0;
const edits = replacements.concat(fieldEdits);
const cleanEnds = new Set();
for (const edit of edits) {
    const newline = source.indexOf('\n', edit.end);
    const end = newline < 0 ? source.length : newline - Number(source[newline - 1] === '\r');
    cleanEnds.add(end);
}
for (const end of cleanEnds) {
    let start = end;
    while (source[start - 1] === ' ' || source[start - 1] === '\t') start--;
    if (start !== end) edits.push({start, end, replacement: ''});
}
for (const edit of edits.sort((a, b) => a.start - b.start)) {
    if (edit.start < cursor) throw new Error('Overlapping JASS edits at character ' + edit.start);
    fragments.push(source.slice(cursor, edit.start), edit.replacement);
    cursor = edit.end;
}
fragments.push(source.slice(cursor));
let script = fragments.join('');

function replaceOnce(text, before, after) {
    const first = text.indexOf(before);
    if (first === -1 || first !== text.lastIndexOf(before)) throw new Error('Choice source anchor changed: ' + before);
    return text.replace(before, after);
}

script = script.replace(/\r\n/g, '\n');
const uiGlobals = /^globals\n([\s\S]*?)\nendglobals\n/.exec(ui);
if (!uiGlobals) throw new Error('Invalid Reforged UI globals');
script = replaceOnce(script, '\nendglobals\n', '\n' + uiGlobals[1] + '\nendglobals\n' + ui.slice(uiGlobals[0].length));
script = replaceOnce(script, 'function main takes nothing returns nothing\n', 'function main takes nothing returns nothing\ncall ChoiceRF_InitUI()\n');

const qcScan = 'set CBS_Ab[cbP*60+CBS_AbN[cbP]]=BlzGetAbilityId(cbA)';
script = replaceOnce(script, qcScan, qcScan + '\n' +
    'set ChoiceRF_CBS_Channel[cbP*60+CBS_AbN[cbP]]=CBS_QcNcl(Hero[cbP],BlzGetAbilityId(cbA))!=""');
const qcTick = 'function CBS_QcTick takes boolean cbB returns nothing';
script = replaceOnce(script, qcTick, [
    'function ChoiceRF_QcChannelKind takes integer slot, integer rawcode returns integer',
    '    local integer index = 0',
    '    loop',
    '        exitwhen index >= CBS_AbN[slot]',
    '        if CBS_Ab[slot*60+index] == rawcode and ChoiceRF_CBS_Channel[slot*60+index] then',
    '            if CBS_AbTg[slot*60+index] and CBS_AbOk[slot*60+index] then',
    '                return 1',
    '            endif',
    '            return 0',
    '        endif',
    '        set index = index + 1',
    '    endloop',
    '    return -1',
    'endfunction',
    qcTick,
].join('\n'));
const qcTickBody = script.indexOf(qcTick);
const qcTickEnd = script.indexOf('\nendfunction', qcTickBody);
let qcFunction = script.slice(qcTickBody, qcTickEnd);
qcFunction = replaceOnce(qcFunction, 'local boolean cbP\n', 'local boolean cbP\nlocal integer cbTargetKind\n');
qcFunction = replaceOnce(qcFunction, 'set CBS_QcWait=CBS_QcWait+1\n', [
    'set cbTargetKind=ChoiceRF_QcChannelKind(cbPl,CBS_QcAb)',
    'if CBS_QcIt==0 and cbTargetKind>=0 then',
    '    if cbTargetKind==0 then',
    '        set CBS_QcAb=0',
    '    elseif CBS_QC or not BlzIsKeyPressed(CBS_Key[CBS_QcKey]) then',
    '        call CBS_QcSend(CBS_QcAb)',
    '        set CBS_QcAb=0',
    '    endif',
    '    return',
    'endif',
    'set CBS_QcWait=CBS_QcWait+1',
    '',
].join('\n'));
script = script.slice(0, qcTickBody) + qcFunction + script.slice(qcTickEnd);

script = replaceOnce(script, 'call ForceUICancel()\n// предмет — "CBQI"', [
    'if cbS==";0" and not ChoiceRF_MouseKnown[GetPlayerId(GetLocalPlayer())] then',
    '    set CBS_QcIt=0',
    '    set cbF=null',
    '    return',
    'endif',
    'call ForceUICancel()',
    '// предмет — "CBQI"',
].join('\n'));

const wrappers = [...adapters].filter(([name]) => rewritten.has(name)).map(([, body]) => body);
if (wrappers.length) {
    const end = /^endglobals[ \t]*\r?\n/m.exec(script);
    if (!end) throw new Error('Cannot find end of JASS globals');
    const insertionPoint = end.index + end[0].length;
    script = script.slice(0, insertionPoint) + '\n' + wrappers.join('\n') + '\n' + script.slice(insertionPoint);
}

const order = rows => [...rows].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const audit = ['status\tnative\tcalls\ttarget',
    ...order(rewritten).map(([name, count]) => ['converted', name, count,
        uiCalls.get(name) || aliases.get(name) || 'ChoiceRF_GetLocalSelected'].join('\t')),
    ...order(rawcodeConverted).map(([name, count]) => ['converted', rawcodeReads, count, name].join('\t')),
    ...order(unresolved).map(([name, count]) => ['unresolved', name, count, '-'].join('\t'))];
fs.mkdirSync(output, {recursive: true});
fs.writeFileSync(path.join(output, 'war3map.j'), script);
fs.writeFileSync(path.join(output, 'native-audit.tsv'), audit.join('\n') + '\n');
const total = rows => [...rows.values()].reduce((sum, count) => sum + count, 0);
console.log('Converted ' + (rewritten.size + Number(rawcodeConverted.size > 0)) + ' names / ' + (total(rewritten) + total(rawcodeConverted)) + ' calls. Unresolved ' +
    unresolved.size + ' names / ' + total(unresolved) + ' calls.');
