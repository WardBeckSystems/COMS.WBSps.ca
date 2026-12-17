/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The COMS rack: the XTM's INTERCOM tab.
 *
 * The user asked for it (user, 2026-12-04: "a whole rack called COMS … the M451, the talkback, the headphone
 * interrupt, the bus slating, the coms line, the transmit, the receiver, the party bus … like talk busses … an
 * operator mic … a push button that routes to all of them … these crosspoints and send levels should be adjustable …
 * 32ME, that ilk screen"). It started with four talk buses and four coms lines (2026-12-04: "make it 8 coms lines").
 * The COMS rack has the M451, eight M494s and the MATRIX. The IFBs show in the Monitoring rack (user, 2026-12-04:
 * "these belong in the monitoring section"): the same view with `part: 'ifb'`, which the host mounts there.
 *
 * The modules:
 * - M451 TALKBACK (1977): the OPERATOR and PRODUCER mics, each heard while its TALK key is in; THRESHOLD (the 5:1
 *   compressor), LEVEL; SLATE (the 25 Hz slating oscillator); the routing keys TB 1 … 4, PARTY, ALL.
 * - M7887 LINE ×8 (its ids stay M494.<n>): a coms line: what comes back (its receiver), TALK (the M451 down the line), CUE (PROGRAM down the
 *   line), PARTY (on the party bus, which it hears minus its own voice), the TALK and CUE send levels.
 * - M7880 PNL ×8: the wide line panel (PANELS tabs; POP OUT at …/M494.<n>), with the keys of the M494 on its own PNL
 *   n.
 * - IFB (in the Monitoring rack): the headphone interrupt: a program receiver, the inputs that interrupt it, and how
 *   far it goes DOWN.
 * - M7886 ×8: the ANNOUNCER TURRET, STN n (user, 2026-12-06: "These are Announcer Turrets", "new number"; "this
 *   should be a turret as well, I would like a rack of these in the intercoms", "4 modules wide that can pop out"):
 *   the speaker grille, MIC ON / OFF (its mic, receiver stn<n>, latched), TALKBACK (open while held), SPEAKER LEVEL
 *   and HEADSET L / R (what it hears: its own STN n mix, on wbs-coms-stn<n>). It has its own tab. POP OUT under its
 *   bottom screw puts it alone in a window at ward-beck.ca/M7886.<n>.
 * - CHAIN ×8: the processing of the mic beside each turret (user, 2026-12-10: "Right beside each announcer turret I
 *   would like an EQ and Compressor and GATE. So turret then channel of processing for the microphone", "each turret
 *   needs this rack setup so now 8 racks"): M467.<40+n> gate → M462B.<40+n> EQ → M466.<40+n> compressor, with its
 *   M466M meter beside it (the gate first: user, 2026-12-10). These are the insert racks' own faces and DSP
 *   (src/modules/insert-rack.ts, in this bay: InsertHost). The Tap wires them (COMS rust wire_chains) and hears the
 *   mic of STN n through them. The IN key of each module is its bypass. Turret n starts a rack of its own: 4 + 4
 *   modules.
 * - M755 ×8: the TALLY beside each turret (user, 2026-12-10: "the module beside the turret should be the TALLY
 *   module … a BIG LIGHT that turns on when the mic turns on … a FLICK button square one that flicks the tally
 *   light"; 2026-12-12: "MIC on is RED... mic off is green"): the archive's M755 1-Lamp Driver Module (1971), one
 *   big lamp, and FLICK (it blinks the lamp while held, three blinks at least). Its lamps are IS-07 tallies
 *   (NMOS-IS-07 tally.ts). It lights red also while an NDI transmitter sends the turret's voice and the far end
 *   puts it on program (stn.program, NDI.WBSps.ca#4).
 * - C303 CAPTIONING ×24 (Captioner.WBSps.ca; user, 2026-12-16: "I would like each announcer to go through a closed
 *   caption module", "each whisper module should be independent"): the last module of each turret's bucket, after the
 *   M466M, and a bucket each for the panels and the lines. Its C304 remote is a strip on the M7886 and the M7880
 *   ("the C304 is a remote for this and should be on the terminal").
 * - MATRIX ×2: the 32ME's kind of screen, five modules wide each, a whole rack together: each source × destination.
 *   The rows go over the two (TALK · PROGRAM · LINES · PANELS, then TURRETS · ROUTER); the columns are in groups
 *   (TALK BUSES · LINES · PANELS · TURRETS · PARTY · IFB · AUX · ZONE). A crosspoint is lit when on, with its send
 *   level in it (click: on / off; wheel or drag: level; double-click: 0 dB). PROGRAM's receiver is under it.
 *
 * Each panel is its own endpoint (user, 2026-12-09: "the intercom matrix should be much larger", "the announcer
 * turrets and the panels and the intercoms are all different panels", "8 announce turrets, then 8 panels then 8
 * module panels"). LINE n (M7887), PNL n (M7880) and STN n (M7886) each have their own receiver (line<n> / pnl<n> /
 * stn<n>, picked at its RX lamp), their own row and column on the MATRIX, and their own transmit. The keys of a
 * panel work its own crosspoints: the M494's to the other LINEs, the M7880's to the other PNLs. The lines and panels
 * each have their own CUE input.
 *
 * The Tap does the audio (COMS.WBSps.ca/rust → /api/coms). The talk buses, the line transmits, the party bus and the
 * IFBs are MXL flows (wbs-coms-tb1 …) for the router and each receiver. Without the Tap, the modules show in colour
 * with nothing lit, and the receivers say 'no TAP'.
 *
 * Files: index.ts (the faces and the view), coms.ts (the client of /api/coms), names.ts (the names), test-points.ts
 * (the TEST VU points), mc3.ts and mc3-socket.ts (MICROCOM III), coms.css.
 */

import { patchRack, markDrawn } from '../../src/modules/rack-patch';
import { InsertRack, installKnobDefs, panelHtml, toT, fromT, rxScrew, rxSlotOpen, rxScrewClick, moveVane, vuSize, type Panel, type PanelKnob, type PanelItem } from '../../src/modules/insert-rack';
import { racks } from '../../src/audio/engine/racks';
import { flowOptions } from '../../src/modules/flow-options';
import { WBS_LOGO_PATH } from '../../src/views/xtm/lib/wbs-logo';
import { shownFrames, putVar, isShown, onShown } from '../../src/modules/visible-loop';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { renderDotMatrix, DM_TALL, DM_R } from '../../src/views/xtm/lib/dot-matrix';
import { DM_GREEN, DM_YELLOW } from '../../src/views/xtm/lib/dot-name';
import { FONT_5X7 } from '../../src/views/xtm/lib/font-5x7';
import { coms, SOURCES, DESTS, LINES, IFBS, KINDS, type Kind, type RxSlot } from './coms';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';
import { openDotKeyboard, type DotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { editTape, maskingTape, tapeBusy, tapeStore, type TapeStore } from '../../src/modules/masking-tape';
import { mountMc3, setMcrVenue, venuePickerHtml } from './mc3';
import { captioner, c303Html, c304Html, paintCaptions, pressCaptions, captionsApiOf } from '../../src/app/captioner-feed';
import { PANEL, popOutPanel, panelOut, onPanels, panelUrl } from '../../src/app/lower-unit-switcher';
import { M462B, M466, m466m, M467, inY } from '../../src/modules/insert-faces';
import type { InsertFace } from '../../src/modules/insert-rack';
import { knobDragT, wheelT } from '../../src/modules/knob-drag';
import { BUSES, dB, DEST_GROUPS, esc, GROUP_START, kindOf, names, nice, ROUTER_NAME, routerNo, setName, SRC_GROUPS, whatIs, zonesNow } from './names';
import { hiddenLive, keyPage, keyTarget, keyTargets, pageStep, PER_PAGE, setKeyPage, setKeyTarget } from './keys';
import { ancPanels, ancScreen, openAnc } from './anc-screen';
import { ancLog, ancLogHtml } from './anc-log';
import { onState } from '../../src/state/statebase';
import { setTest, testChoices, testDbfs, testName, testOn } from './test-points';

/* The keys (user, 2026-12-04: "in the coms I would like buttons like this … like swooped pyramids … one per talk
 * down … so each M494 has 8 like each module … and has a little screen that displays the input … same as xtm but
 * red"): the square keys of the intercom key panel, black (the module's own pair white), with faces like swooped
 * pyramids and the lamp IN the key (lit while it is down). Their names are in a red dot-matrix strip (the XTM's 5x7
 * display, red), and the column numbers are on a yellow strip under them. */

/** The size of a COMS face in mm: 40.64 wide, from 128 to 4 high. Why: `box` places each screen on the panel. */
const W = 40.64, TOP = 128, SPAN = 124;
/**
 * The width of the panel that the screens go on: one module, or the five of a panel alone (WIDE), or the turret's
 * four. Why: render() sets it before it draws each face.
 */
let faceW = W;
/** Gives the CSS of a box over the panel from panel mm. Why: the screens and strips sit on the panel art. */
const box = (x0: number, y0: number, x1: number, y1: number) =>
  `left:${((x0 / faceW) * 100).toFixed(2)}%;top:${(((TOP - y0) / SPAN) * 100).toFixed(2)}%;width:${(((x1 - x0) / faceW) * 100).toFixed(2)}%;height:${(((y0 - y1) / SPAN) * 100).toFixed(2)}%`;
/** Gives text that the 5x7 font has (upper case; a blank for the rest). Why: the dot-matrix screens. */
const dmText = (t: string) => [...t.toUpperCase().replace(/[—–]/g, '-')].map((c) => (FONT_5X7[c] ? c : ' ')).join('');
/**
 * Gives the dots of one line of a screen, spread so that the line fills the screen from side to side.
 *
 * Why: a screen's text sticks to both sides of its window, east and west (user, 2026-12-12: "always sticky east
 * west"). The window is often wider than the text at its own spacing, so each character gets a wider place; the dots
 * keep their size. `vbw` is the width of the view box that has the shape of the window.
 */
function spreadLine(line: string, vbw: number, y: number, on: string | ((i: number) => [string, string]), off = ''): string {
  const pitch = Math.max(6.2, (vbw - 2) / Math.max(1, line.length));
  const x0 = (vbw - pitch * line.length) / 2 + 1.6;
  const ink = typeof on === 'function' ? on : () => [on, off] as [string, string];
  return [...line].map((c, i) => { const [a, b] = ink(i); return renderDotMatrix(c, x0 + i * pitch, y, 1, a, b, DM_TALL, DM_R); }).join('');
}
/** The ink of a COMS screen. */
type Ink = 'red' | 'yellow' | 'green';
/** Gives the lit and unlit colours of an ink. */
const inkDots = (ink: Ink): [string, string] => ink === 'yellow' ? [DM_YELLOW, '#2a2304'] : ink === 'green' ? [DM_GREEN, '#0f1a12'] : ['#ff3b2f', '#1b1a1a'];
/** Gives the width of a view box with the shape of a window of `x0…x1` by `y0…y1` and the height `vbh`. Why: spreadLine fills that width. */
const windowVbw = (x0: number, y0: number, x1: number, y1: number, vbh: number, least: number): number =>
  Math.max(least, vbh * Math.abs(x1 - x0) / Math.max(0.1, Math.abs(y1 - y0)));
/**
 * Gives a dot-matrix window: `cells` names side by side (one per column), or one line of text. Red, or yellow for a
 * label of the user (user, 2026-12-05: "IF IT's YELLOW dot matrix it is a user label"). `ink` is one ink for the
 * whole window or one for each cell: only the name of an open key goes green (user, 2026-12-13, "P4 PRTY P6" all green
 * with PRTY alone lit: if it glows it goes). Why: each name and value on the COMS faces.
 */
export function screen(x0: number, y0: number, x1: number, y1: number, cells: string[], title = '', width = 0, ink: Ink | Ink[] = 'red', rows: 1 | 2 = 1): string {
  // Each cell is `width` characters wide (the windows of a kind keep one size of letter).
  // one line of dots across the whole window: each cell centred in its `chars`, a space between cells, so the unlit
  // dots show in the blank space too (user, 2026-12-09: "the off dot matrix should display the blank space")
  const chars = rows === 2 ? Math.max(width, 1) : Math.max(width, 1, ...cells.map((c) => c.length));
  const fit = (t: string) => { const l = Math.floor((chars - t.length) / 2); return ' '.repeat(l) + t + ' '.repeat(chars - t.length - l); };
  // two rows a key (user, 2026-12-09: "all intercoms have double rowed alphas allowing for 8 chars"): a name broken at
  // its space when both halves fit, else after `chars` letters
  const two = (c: string): [string, string] => {
    const t = dmText(c).trim().replace(/\s+/g, ' ');
    if (t.length <= chars) return [t, ''];
    // at a space or a hyphen (WARD-BECK → WARD / BECK), the break itself not shown
    const k = t.search(/[ -]/);
    if (k > 0 && k <= chars) return [t.slice(0, k), t.slice(k + 1).replace(/[ -]/g, '').slice(0, chars)];
    const u = t.replace(/[ -]/g, '');
    return [u.slice(0, chars), u.slice(chars, chars * 2)];
  };
  const parts = (cells.length ? cells : ['']).map((c) => (rows === 2 ? two(c) : [dmText(c).slice(0, chars), '']));
  const lines = Array.from({ length: rows }, (_, r) => parts.map((p) => fit(p[r])).join(' '));
  // a bit taller, the dots smaller and spaced, the unlit ones neutral (user, 2026-12-12: "cheat them a bit taller and
  // spaced out so we see the dots", "remove the red bg from the red dots")
  const vbh = 10.5 * rows, vbw = windowVbw(x0, y0, x1, y1, vbh, lines[0].length * 6.2 + 2);
  // green: a TALK key under it is open (user, 2026-12-13: "when the user has a talkback key open it should change the
  // colour of the dots to green")
  // the ink of the cell under character i (a cell is `chars` letters and a space)
  const inkAt = (i: number): [string, string] => inkDots(Array.isArray(ink) ? ink[Math.min(ink.length - 1, Math.floor(i / (chars + 1)))] ?? 'red' : ink);
  const dots = lines.map((line, r) => spreadLine(line, vbw, 1 + r * 10.5, inkAt)).join('');
  return `<div class="coms-screen${ink === 'yellow' ? ' coms-yellow' : ''}" style="${box(x0, y0, x1, y1)}" title="${esc(title || cells.join(' · '))}"><svg viewBox="0 0 ${vbw} ${vbh}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${dots}</svg></div>`;
}
/**
 * Gives a yellow (or red) window of one line, up to `per` characters, its letters two rows tall: the turret's name
 * (user, 2026-12-13: "this should be one line 16 chars 2 tall"). Why: a name of sixteen read as one line, not spread
 * over two.
 */
function screenTall(x0: number, y0: number, x1: number, y1: number, text: string, title: string, per = 16, ink: 'red' | 'yellow' = 'yellow'): string {
  // Letters at full height always: the view box is as wide as the text, the svg as tall as the window, and a name
  // longer than the window scrolls instead of shrinking (user, 2026-12-13: "TURRET 8" squeezed; "never scale it down")
  const t = dmText(text).trim().slice(0, per) || ' ';
  const vbh = 19.5, pitch = 12.4, vbw = t.length * pitch + 1.6; // dots 2 apart both ways: letters not squeezed
  const on = ink === 'yellow' ? DM_YELLOW : '#ff3b2f', off = ink === 'yellow' ? '#2a2304' : '#1b1a1a';
  const dots = [...t].map((c, i) => renderDotMatrix(c, 2 + i * pitch, 1, 2, on, off, DM_TALL, DM_R)).join('');
  return `<div class="coms-screen coms-full${ink === 'yellow' ? ' coms-yellow' : ''}" style="${box(x0, y0, x1, y1)}" title="${esc(title)}"><svg viewBox="0 0 ${vbw.toFixed(1)} ${vbh}" aria-hidden="true">${dots}</svg></div>`;
}
/**
 * The labels and tape of the strips, by strip cell, kept in this browser (src/modules/masking-tape.ts). Why: the
 * user asked for it (user, 2026-12-06: "red orange yellow and the colours"; 2026-12-07: "randomly torn piece of
 * MASKING TAPE", "COLOURS", "TEXT", "a pencil").
 */
const tapes = tapeStore('xtm.coms');
/**
 * Gives a strip under a bank of keys: a piece of masking tape for each column, with its number or the label written
 * on it (a click: write, colour or draw on it). Why: the user names the keys.
 */
const numbers = (x0: number, y0: number, x1: number, y1: number, nums: string[], id = '', col?: string) =>
  `<div class="coms-nums" style="${box(x0, y0, x1, y1)}">${nums.map((n, i) =>
    maskingTape(id ? tapes : null, id ? `${id}.${i}` : '', n, { cls: 'coms-tape', seed: `${id || box(x0, y0, x1, y1)}.${i}`, col })).join('')}</div>`;
/** Puts the extras (screens, strips) on a panel. Why: panelHtml draws only the panel. */
const onPanel = (html: string, extra: string) => html.replace(/<\/div>$/, `${extra}</div>`);
/**
 * Makes the panel's push buttons intercom keys: square, with the facets and the lamp in the key (not in a lower
 * key). Why: the intercom key look.
 */
const keyify = (html: string, lower: (key: string) => boolean = () => false) =>
  html.replace(/<button type="button" class="ir-p ir-push ir-push-(\w+)([^"]*)" ([^>]*)><\/button>/g, (_m, col: string, act: string, rest: string) => {
    const key = /data-ir-key="([^"]+)"/.exec(rest)?.[1] ?? '';
    const lo = lower(key);
    // BACK / NEXT of a page (m494Panel) are momentary: lit, the lamp glows but the key does not stay down
    if (key.startsWith('page_')) { if (act.includes('active')) act = act.replace(' active', ' coms-key-lit'); rest = rest.replace(/ aria-pressed="\w+"/, ''); }
    return `<button type="button" class="ir-p ir-push ir-push-${col}${act} coms-key coms-key-${col === 'white' ? 'white' : 'black'}${lo ? ' coms-key-lo' : ''}" ${rest}>${lo ? '' : '<i class="coms-led"></i>'}</button>`;
  });

/** Gives a key with its name in a red window beside it and the lamp in the key. Why: the M451's rows. */
const keyRow = (key: string, label: string, y: number, colour: 'red' | 'white' | 'black', value?: number): PanelItem[] => [
  { kind: 'push', key, label, at: [8, y], d: 7.5, colour: colour === 'white' ? 'white' : 'black', value },
];
/** Gives the red name window of a key row. Why: the M451's rows. */
const rowScreen = (label: string, y: number) => screen(14, y + 2.6, 37.6, y - 2.6, [label], '', 8);
/** Gives a level knob of a COMS face. Why: all COMS knobs have one look. */
const knob = (key: string, label: string, y: number, min: number, max: number, scale: [number, string][], unit = 'dB'): PanelKnob => ({
  kind: 'knob', key, label, at: [20.3, y], d: 10, min, max, step: 0.5, unit, scale, fmt: (v) => `${dB(v)} dB`,
});

/**
 * The heights of the M451. From the top: the user's own line (its name, RX / TX, TALK and CUE levels, NDI, CUE and its
 * program, the LINE screen), the two mics, THRESHOLD beside LEVEL, SLATE, and the routing keys.
 *
 * Why: the user asked for it (user, 2026-12-16: the super panel's TALK / CUE module "should be a part of the M451 … the
 * M451 should then become all together with the 7888"). One module has the whole talk side of the panel.
 */
const M451_Y = { name: 126.2, lamp: 117.6, knob: 108.6, cue: 93.6, line: 88.6, op: 79, prod: 70.6, dyn: 59, slate: 42.6, tb1: 34.8, tb2: 27, party: 19.2, all: 11.4 };
/** The M451's THRESHOLD knob (the compressor). Why: M451_PANEL. */
const THRESHOLD = { ...knob('threshold_db', 'THRESHOLD', 0, -40, 0, [[-40, '−40'], [-20, '−20'], [0, '0']]), at: [10.6, M451_Y.dyn], d: 8 } as PanelKnob;
/** The M451's LEVEL knob. Why: M451_PANEL. */
const LEVEL = { ...knob('level_db', 'LEVEL', 0, -20, 10, [[-20, '−20'], [0, '0'], [10, '+10']]), at: [30, M451_Y.dyn], d: 8 } as PanelKnob;
/** The routing keys of the M451. Why: each is a crosspoint of the talk; ALL is each bus at once. */
const M451_ROUTES = ['TB1', 'TB2', 'TB3', 'TB4', 'PARTY', 'ALL'] as const;
/** Where each routing key of the M451 is: TB 1-4 two to a row, PARTY and ALL a row each. Why: M451_PANEL and its screens. */
const M451_AT: Record<(typeof M451_ROUTES)[number], [number, number]> = {
  TB1: [6, M451_Y.tb1], TB2: [24.5, M451_Y.tb1], TB3: [6, M451_Y.tb2], TB4: [24.5, M451_Y.tb2], PARTY: [8, M451_Y.party], ALL: [8, M451_Y.all],
};
/** The M451 TALKBACK panel, without the user's line (m451Line). Why: the first module of the bucket. */
const M451_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...keyRow('op_talk', 'OPERATOR', M451_Y.op, 'white'),
    ...keyRow('prod_talk', 'PRODUCER', M451_Y.prod, 'white'),
    THRESHOLD, { kind: 'text', at: [10.6, M451_Y.dyn - 9.5], s: 'THRESHOLD', size: 2.1 },
    { kind: 'led', label: 'compressing', at: [20.3, M451_Y.dyn - 5.5], colour: 'amber', meter: 'gr' },
    LEVEL, { kind: 'text', at: [30, M451_Y.dyn - 9.5], s: 'LEVEL', size: 2.1 },
    ...keyRow('slate', 'SLATE', M451_Y.slate, 'black'),
    // The routing keys, one for each talk bus: each is a crosspoint of the talk. ALL (white): each bus at once.
    // Two to a row, each key with its name to its right; PARTY and ALL each a row of their own (user, 2026-12-13: "the
    // all key should be in its own row. one rows of 2 buttons not 3 wide", "wider dot matrix text").
    ...M451_ROUTES.map((k): PanelItem => ({ kind: 'push', key: `to_${k}`, label: `TALK to ${k}`, at: M451_AT[k], d: 6.8, colour: k === 'ALL' ? 'white' : 'black' })),
  ],
};
/** The screens of the M451. Why: the names of its rows. */
const M451_EXTRA = rowScreen('OPERATOR', M451_Y.op) + rowScreen('PRODUCER', M451_Y.prod) + rowScreen('SLATE', M451_Y.slate)
  + (['TB1', 'TB2', 'TB3', 'TB4'] as const).map((k) => { const [x, y] = M451_AT[k]; return screen(x + 4.2, y + 2.4, x + 13.6, y - 2.4, [k], '', 3); }).join('')
  + rowScreen('PARTY', M451_AT.PARTY[1]) + rowScreen('ALL', M451_AT.ALL[1]);

/** Gives a send-level knob of a line (−∞ … +10 dB). Why: the TALK and CUE levels, and the turret's levels. */
const lineKnob = (key: string, label: string, y: number) => knob(key, label, y, -60, 10, [[-60, '−∞'], [-20, '−20'], [0, '0'], [10, '+10']]);
/**
 * One page of the M7887: three cells of the nine, a red names screen over their keys, BACK and NEXT above it.
 *
 * Why: the user asked for it (user, 2026-12-13: "this is too high density.... make it only 6 buttons per module"):
 * the three rows of three became one row of three that steps through the nine (web/keys.ts keyPage). The height that
 * the two other rows had goes to bigger keys, a taller screen and a taller tape (modules fit the height: no empty
 * band). Before, the rows were 10 % larger than the M494's (user, 2026-12-08: "all 10 % larger").
 * - PAGE_X: the three columns, as wide apart as the module lets keys of PAGE_D.
 * - PG: the y of the BACK / NEXT row, the names screen (top, bottom), the upper and lower keys, the tape (top,
 *   bottom). The tape goes down to the bottom screw (user, 2026-12-09: "the bottom row can kiss the screw").
 */
const PAGE_X = [7.3, 20.32, 33.34], PAGE_D = 11.4;
const PG = { ring: 79.6, names0: 74.2, names1: 62.4, up: 54, lo: 39.8, nums0: 32, nums1: 10.5 };
/** The half width of the names screen and the tape, from the middle of the panel. Why: the edges of the keys. */
const PAGE_HW = 18.6, BC = 20.32;
/** The x of BACK and NEXT, and their size. Why: the ring keys sit over the outer columns. */
const RING_X = [5.4, 35.24], RING_D = 6.6;
/** The cells, in line order, three to a page; the ninth is ALL. Why: the M494's pages. */
const CELLS = [...LINES, 'ALL'] as const;
/**
 * The y of the levels and CUE above the rows, and of the lamps over the left edges of the knobs. Why: the M494's
 * top.
 */
const KNOB_Y = 106, CUE_Y = 89, LAMP_Y = 115.5;
/**
 * The lines that have an NDI key: 1 … 4, one for each NDI transmitter / receiver pair (NDI.WBSps.ca has four).
 *
 * Why: the NDI LINE preset (NDI.WBSps.ca#6) patches LINE n to NDI RX n and out on NDI TX n. The face does not ask
 * the NDI rack (no imports between module repos); the Tap refuses a line that NDI has no slot for.
 */
const NDI_LINES = 4;
/** Tells if LINE n is on NDI now: its receiver takes NDI RX n. Why: the NDI key's lamp (if it glows it goes). */
const onNdi = (n: number) => coms.s.rx[`line${n}` as RxSlot]?.flow === `wbs-ndi-rx${n}`;
/**
 * Gives the two keys of cell i of a line or panel (kind k, number n): what the cell is assigned to (web/keys.ts),
 * else its default (its line; PARTY over TALK in its own cell; ALL in the ninth).
 *
 * Why: any cell can be assigned a new key or a talk-back bus (user, 2026-12-12). The upper key TALKs to the
 * assignment, the lower key LISTENs to it; a destination that is not a source (a talk bus, PARTY, an IFB, an AUX, a
 * zone) has nothing to LISTEN to, so its lower key does nothing.
 */
const cellKeys = (k: Kind, n: number, i: number, x: number, up: number, lo: number, dia: number): PanelItem[] => {
  const m = CELLS[i]!, a = keyTarget(`${k}${n}`, i), word = k === 'PNL' ? 'panel' : 'line';
  if (a === 'ALL' || (!a && m === 'ALL')) {
    return [{ kind: 'push', key: 'talk_all', label: `TALK to every ${word}`, at: [x, up], d: dia, colour: 'black' },
      { kind: 'push', key: 'listen_all', label: `LISTEN to every ${word}`, at: [x, lo], d: dia, colour: 'black' }];
  }
  if (!a && m === n) {
    return [{ kind: 'push', key: 'party', label: `PARTY: this ${word} on the party bus`, at: [x, up], d: dia, colour: 'white' },
      { kind: 'push', key: 'talk', label: `TALK: the M451 down this ${word}`, at: [x, lo], d: dia, colour: 'white' }];
  }
  const t = a ?? `${k}${m}`, src = (SOURCES as readonly string[]).includes(t);
  return [{ kind: 'push', key: `to_${t}`, label: `TALK to ${nice(t)}`, at: [x, up], d: dia, colour: 'black' },
    { kind: 'push', key: src ? `from_${t}` : `nolisten_${i}`, label: src ? `LISTEN to ${nice(t)}` : `${nice(t)}: nothing to LISTEN to`, at: [x, lo], d: dia, colour: 'black' }];
};
/** Gives what cell i of a line or panel says on its name screen (max. 9 letters, two rows of 4). Why: the screens. */
const cellLabel = (k: Kind, n: number, i: number): string => {
  const m = CELLS[i]!, a = keyTarget(`${k}${n}`, i);
  if (!a) return m === n ? 'PRTY' : m === 'ALL' ? 'ALL' : shortName(k, m);
  if (a === 'ALL') return 'ALL';
  const kd = kindOf(a);
  return kd ? shortName(kd[0], kd[1]) : dmText(nice(a)).trim().replace(/\s+/g, ' ').slice(0, 9);
};
/**
 * Tells if the TALK key of cell i of a line or panel is open: the upper key (TALK to its target, PARTY on the line's own
 * cell, TALK to every one on ALL). Why: its names screen goes green while one is (user, 2026-12-13: "when the user has a
 * talkback key open it should change the colour of the dots to green").
 */
const cellTalking = (k: Kind, n: number, i: number): boolean => {
  const d = `${k}${n}`, m = CELLS[i], a = keyTarget(d, i);
  if (m === undefined && !a) return false; // a key of the super panel with nothing assigned
  if (a === 'ALL' || (!a && m === 'ALL')) return others(k, n).every((o) => coms.xp(d, o).on);
  if (!a && m === n) return coms.xp(d, 'PARTY').on;
  return coms.xp(d, a ?? `${k}${m}`).on;
};
/** Gives the ink of the names screen over cells `is`: green while one of their TALK keys is open, else red. */
const talkInk = (k: Kind, n: number, is: number[]): 'red' | 'green' => (is.some((i) => cellTalking(k, n, i)) ? 'green' : 'red');
/** Gives the ink of each name over cells `is`: green only over an open TALK key (user, 2026-12-13: only the selected one). */
const talkInks = (k: Kind, n: number, is: number[]): ('red' | 'green')[] => is.map((i) => (cellTalking(k, n, i) ? 'green' : 'red'));
/** Gives what cell i is, in words (its default when not assigned). Why: the titles and the list of the pick. */
const cellWhat = (k: Kind, n: number, i: number): string => {
  const m = CELLS[i]!, a = keyTarget(`${k}${n}`, i);
  return a ? (a === 'ALL' ? 'ALL' : nice(a)) : m === n ? 'PARTY + TALK' : m === 'ALL' ? 'ALL' : nice(`${k}${m}`);
};
/**
 * Gives a click area over each third of a bank's name screen. On the M7880 a click opens the list of what the cell
 * can be (assign()). On the M7887 (`paged`) a tap steps to the next three keys, and a hold or a right click opens
 * that list.
 *
 * Why: the assignment of the keys (user, 2026-12-12), and the pages of the M7887 (user, 2026-12-13: "make it only 6
 * buttons per module"; the user chose a tap on the screen to step, like BACK / NEXT).
 */
const assignHits = (k: Kind, n: number, bank: number, x0: number, y0: number, x1: number, y1: number, paged = false): string => {
  const w = (x1 - x0) / 3;
  return [0, 1, 2].map((j) => {
    const i = bank * 3 + j;
    const how = paged ? 'tap: the next 3 keys · hold or right click: assign this key' : 'click: assign this key';
    return `<div class="coms-pick coms-assign" data-coms-assign="${k}${n}:${i}"${paged ? ` data-coms-page="${k}${n}"` : ''} role="button" tabindex="0" aria-haspopup="listbox" style="${box(x0 + w * j, y0, x0 + w * (j + 1), y1)}" title="${esc(`KEY ${i + 1}: ${cellWhat(k, n, i)} (${how})`)}"></div>`;
  }).join('');
};
/**
 * Gives the panel of a coms line (the M494), a key panel.
 *
 * Its input is on a small screen at the top. Under it are TALK and CUE LEVEL, CUE (PROGRAM down the line), and the
 * RX and TX lamps over the left edges of the knobs with their names to the right (user, 2026-12-04: "cue and levels
 * and indicators above"; 2026-12-10: "the bul should be to the left edge of the pot"). Then one page of three cells
 * of the nine (user, 2026-12-13: "this is too high density.... make it only 6 buttons per module"; before, 2026-12-04:
 * "3 rows of 3"): one cell for each coms line, the ninth ALL (each other line at once). BACK and NEXT over the page
 * step round the three pages (web/keys.ts). Each cell is a split pair: the upper key (its lamp in it) TALKs to that
 * line (this line → it); the lower key LISTENs (it → this line). Its own column has the white pair: PARTY (this line
 * on the party bus) over TALK (the M451 down this line).
 *
 * Why: each M494 is the face of one line.
 */
const m494Panel = (n: number): Panel => ({
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...[0, 1, 2].flatMap((j): PanelItem[] => cellKeys('LINE', n, keyPage(`LINE${n}`) * PER_PAGE + j, PAGE_X[j]!, PG.up, PG.lo, PAGE_D)),
    // BACK and NEXT: the setting ring (src/views/xtm/lib/dot-step.ts) on the keys of the intercom. A lamp lit in one
    // of them: a key is in on the page that it goes to (lineFace, hiddenLive).
    { kind: 'push', key: 'page_back', label: 'BACK: the 3 keys before', at: [RING_X[0]!, PG.ring], d: RING_D, colour: 'black' },
    { kind: 'text', at: [RING_X[0]! + 8.4, PG.ring - 0.7], s: 'BACK', size: 2.1 },
    { kind: 'push', key: 'page_next', label: 'NEXT: the next 3 keys', at: [RING_X[1]!, PG.ring], d: RING_D, colour: 'black' },
    { kind: 'text', at: [RING_X[1]! - 8.4, PG.ring - 0.7], s: 'NEXT', size: 2.1 },
    { ...lineKnob('talk_db', 'TALK LEVEL', KNOB_Y), at: [10.6, KNOB_Y], d: 8 }, { kind: 'text', at: [10.6, KNOB_Y - 9.5], s: 'TALK', size: 2.1 },
    { ...lineKnob('cue_db', 'CUE LEVEL', KNOB_Y), at: [30, KNOB_Y], d: 8 }, { kind: 'text', at: [30, KNOB_Y - 9.5], s: 'CUE', size: 2.1 },
    { kind: 'push', key: 'cue', label: 'CUE: PROGRAM down this line', at: [8, CUE_Y], d: 7.5, colour: 'black' },
    // Each lamp is at the left edge of its pot, and its name is to the right (user, 2026-12-10: "the rx light should be
    // on the left and the tx and rx to the right of the bul", "the bul should be to the left edge of the pot").
    { kind: 'led', label: 'receiving', at: [8.9, LAMP_Y], colour: 'green', meter: 'rx' }, { kind: 'text', at: [13.4, LAMP_Y - 0.6], s: 'RX', size: 1.8 },
    { kind: 'led', label: 'transmitting', at: [28.3, LAMP_Y], colour: 'red', meter: 'tx' }, { kind: 'text', at: [32.8, LAMP_Y - 0.6], s: 'TX', size: 1.8 },
    // NDI: this line out on NDI TX n and back on NDI RX n, one push (NDI.WBSps.ca#6); lines 1 … 4 only
    ...(n <= NDI_LINES ? [{ kind: 'push', key: 'ndi', label: `NDI: this line out on NDI TX ${n} and back on NDI RX ${n}`, at: [20.32, KNOB_Y - 8.6], d: 4.8, colour: 'black' } as PanelItem,
      { kind: 'text', at: [20.32, KNOB_Y - 4.6], s: 'NDI', size: 1.8 } as PanelItem] : []),
  ],
});

/**
 * Gives the lamps of BACK and NEXT on line n: lit when the page that the key goes to has a key that is in (`vals`:
 * the face's own key states).
 *
 * Why: a key that is in on a page not shown must not be lost (user, 2026-12-13: "make it only 6 buttons per
 * module"; if it glows it goes). Of the ways to show it (the screen glowing, a lamp per page, the ring keys), the
 * lamp in BACK / NEXT is the clearest: with three pages the two not shown are exactly the one BACK goes to and the
 * one NEXT goes to, so the lit key says which way the live key is, and one push shows it. It is the lamp of the
 * intercom key, the same as on a key that is in.
 */
const pageLamps = (n: number, vals: Record<string, number | boolean>) => {
  const live = CELLS.map((_, i) => cellKeys('LINE', n, i, 0, 0, 0, 0).some((it) => it.kind === 'push' && vals[it.key] === true));
  const h = hiddenLive(keyPage(`LINE${n}`), live);
  return { page_back: h.back, page_next: h.next };
};

/**
 * The M7880: a line alone at its own address (PANEL), five modules wide, each part twice the size (user, 2026-12-06:
 * "when the intercom is in full screen mode... the buttons should be 2X in size spread across M494-1 2 3 4 5
 * modules"). Why: its width in modules and in mm.
 */
const WIDE = 5, WW = W * WIDE;
/** The width of one of the nine cells in one row, and the centre of cell i. Why: the M7880's keys. */
const WCELL = WW / 9, wx = (i: number) => WCELL * (i + 0.5);
/** The y of the M7880's row: names, upper key, lower key, numbers. Why: the M7880's keys. */
const WB = { names: 73, up: 57, lo: 41, nums: 28 };
/**
 * Gives the M7880 panel of line n: the name across the top, the levels, lamps and CUE under it, then the nine cells
 * in one row. Why: a panel alone in its window.
 */
const m494Wide = (n: number): Panel => ({
  w: WW, top: 128, bottom: 4,
  items: [
    ...CELLS.flatMap((_, i): PanelItem[] => cellKeys('PNL', n, i, wx(i), WB.up, WB.lo, 14.4)),
    { ...lineKnob('talk_db', 'TALK LEVEL', 104), at: [26, 104], d: 16 }, { kind: 'text', at: [26, 86.5], s: 'TALK', size: 3.6 },
    { ...lineKnob('cue_db', 'CUE LEVEL', 104), at: [66, 104], d: 16 }, { kind: 'text', at: [66, 86.5], s: 'CUE', size: 3.6 },
    { kind: 'led', label: 'receiving', at: [43, 118], colour: 'green', meter: 'rx', size: 7 }, { kind: 'text', at: [36.4, 117.4], s: 'RX', size: 3.6 },
    { kind: 'led', label: 'transmitting', at: [83, 118], colour: 'red', meter: 'tx', size: 7 }, { kind: 'text', at: [76.4, 117.4], s: 'TX', size: 3.6 },
    { kind: 'push', key: 'cue', label: 'CUE: PROGRAM (or its own CUE input) to this panel', at: [116, 100], d: 15, colour: 'black' },
  ],
});
/**
 * Gives the screens and strips of the M7880: a names screen and a yellow strip for each three cells, as on the
 * module. Why: onPanel adds them.
 */
const m494WideExtra = (n: number) => {
  const rx = coms.s.rx[`pnl${n}` as RxSlot];
  const input = coms.online ? (rx?.label || rx?.flow || '-') : 'NO TAP';
  const name = names[`PNL${n}`]; // the M7880 panel's own name (user, 2026-12-09: "the announcer turrets and the panels and the intercoms are all different panels")
  // one line of eight letters the window's whole height (it was two small rows), as the turret's name; nothing
  // received shows PANEL n, not a lone dash (user, 2026-12-13: "ditto here big letters")
  return screen(100, 127, 200, 113, [name ?? (input === '-' ? `PANEL ${n}` : input)], `PANEL ${n}${name ? ` ${name}` : ''} receives: ${input} (click: name it)`, 8, 'yellow')
    .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="PNL${n}" data-coms-max="16" role="button" tabindex="0"`)
    + [0, 1, 2].map((k) => {
      const ms = CELLS.slice(k * 3, k * 3 + 3), x0 = WCELL * 3 * k + 1.2, x1 = WCELL * 3 * (k + 1) - 1.2;
      return screen(x0, WB.names + 6.2, x1, WB.names - 7.4, [0, 1, 2].map((j) => cellLabel('PNL', n, k * 3 + j)), '', 4, talkInks('PNL', n, [0, 1, 2].map((j) => k * 3 + j)), 2)
        + assignHits('PNL', n, k, x0, WB.names + 6.2, x1, WB.names - 7.4)
        // The tape is three lines tall (user, 2026-12-09: "masking tape should be 3 lines"): room to write who is on
        // the
        // key. The tapes stay where they were written: keyed LINE<n> (the M7880's since it was LINE n's).
        + numbers(x0, WB.nums + 3, x1, WB.nums - 15, ms.map((m) => (m === 'ALL' ? '' : String(m))), `LINE${n}.${k}`).replace('class="coms-nums"', 'class="coms-nums coms-nums3"');
    }).join('')
    + cueScreen('PNL', n, 127, 105, 200, 95)
    + rxHit('PNL', n, 35, 124, 51, 108)
    // the C304: the remote of its captioner (user, 2026-12-16)
    + c304Html(`pnl${n}`, box(100, 91, 200, 81))
    // Its ANC receiver, below the tape, as wide as the module (user, 2026-12-16).
    + ancScreen(`pnl${n}`, box(1.2, 11.8, WW - 1.2, 4.2), 40);
};
/**
 * The M7886 announcer turret (the panel in the photos of the 1994 TV broadcast intercom): four modules wide. Why:
 * its width in mm.
 */
const SW = W * 4;
/** Gives a level knob along the foot of the turret. Why: SPEAKER and HEADSET L / R. */
const STN_KNOB = (key: string, label: string, x: number): PanelItem => ({ ...lineKnob(key, label, 41), at: [x, 41], d: 14 });
/**
 * The turret's SPEAKER DIM knob (−∞ … 0 dB): how far the speaker goes down while its own mic is open. Why: the speaker
 * must not feed the mic (COMS#3, as a console's mic-on dim). It is small, beside MIC ON.
 */
const STN_DIM = { ...knob('dim_db', 'SPEAKER DIM: the speaker goes down this much while the mic is open', 0, -60, 0, [[-20, '−20']]), at: [145, 97], d: 10 } as PanelKnob;
/**
 * The M7886 panel: the speaker grille top left, MIC over its ON key, OFF and TALKBACK under them, the three levels
 * under the grille, then the long ANC message screen (anc-screen.ts), and the WBS badge below it, bottom right. Why: the turret face.
 */
const STN_PANEL: Panel = {
  w: SW, top: 128, bottom: 4,
  items: [
    { kind: 'text', at: [118, 113], s: 'MIC', size: 3.4 },
    { kind: 'push', key: 'mic_on', label: 'MIC ON: the turret talks (its own STN row on the MATRIX)', at: [118, 100], d: 15, colour: 'white' },
    // The input of its own mic: a click on the RX lamp (user, 2026-12-09: each panel has its own receive).
    { kind: 'led', label: 'receiving', at: [145, 113], colour: 'green', meter: 'rx' }, { kind: 'text', at: [140.2, 112.1], s: 'RX', size: 2.6 },
    { kind: 'text', at: [118, 88.5], s: 'ON', size: 3.4 },
    STN_DIM, { kind: 'text', at: [145, 88.5], s: 'DIM', size: 3 },
    { kind: 'push', key: 'mic_off', label: 'MIC OFF', at: [118, 72], d: 15, colour: 'black' },
    { kind: 'text', at: [118, 60.5], s: 'OFF', size: 3.4 },
    { kind: 'push', key: 'talkback', label: 'TALKBACK: hold to talk (momentary)', at: [145, 72], d: 15, colour: 'black' },
    { kind: 'text', at: [145, 60.5], s: 'TALKBACK', size: 3.4 },
    STN_KNOB('spk_db', 'SPEAKER LEVEL', 20), { kind: 'text', at: [20, 28], s: 'SPEAKER LEVEL', size: 3 },
    STN_KNOB('hs_l_db', 'HEADSET L', 46), { kind: 'text', at: [46, 28], s: 'L', size: 3 },
    STN_KNOB('hs_r_db', 'HEADSET R', 72), { kind: 'text', at: [72, 28], s: 'R', size: 3 },
    { kind: 'text', at: [59, 22], s: 'HEADSET', size: 3 },
  ],
};
/**
 * The M755 TALLY beside turret n: one big lamp (green: mic off; RED: mic on, on air; yellow: TALKBACK held) and
 * FLICK. Why: the user asked for a tally beside each turret.
 */
const TALLY_PANEL: Panel = {
  w: W, top: 128, bottom: 4,
  items: [
    { kind: 'push', key: 'flick', label: 'FLICK: blink the tally light (while held)', at: [W / 2, 40], d: 15, colour: 'black' },
    { kind: 'text', at: [W / 2, 28.5], s: 'FLICK', size: 3.4 },
  ],
};
/**
 * Gives the big lamp of the tally: mic on lights it red (user, 2026-12-12: "MIC on is RED... mic off is green"),
 * TALKBACK yellow over it; unlit it shows green. Why: onPanel adds it.
 */
const tallyExtra = (n: number) =>
  // its masking tape, fed by the turret (~ = inherited; user, 2026-12-12: "~Turret feeds this")
  numbers(3.2, 24, 37.4, 9.5, [fed(n, 1)], `M755.${n}`, fedCol(n, 1))
  + `<div class="coms-tally" data-ir-lamp="mic" style="${box(4.3, 118, 36.3, 54)}" title="${esc(`TALLY: announcer ${n}'s mic (red on or on program over NDI, yellow talkback, green off)`)}"><i class="coms-tally-tb" data-ir-lamp="tb"></i></div>`;
/** The shortest flick without a Tap, in ms: three blinks. Why: a short press still shows. With a Tap, the Tap keeps it. */
const FLICK_MIN_MS = 900;
/**
 * Blinks the tally here while the FLICK key is held, three blinks at least. Why: FLICK without a Tap. With one, the
 * key goes to the Tap and paint() blinks the lamp on each console and in each window (user, 2026-12-16: "the flick is
 * local only").
 */
function flick(lamp: HTMLElement | null, held?: Promise<void>): void {
  if (!lamp) return;
  lamp.classList.add('coms-flick');
  const t0 = performance.now();
  void (held ?? Promise.resolve()).then(() => setTimeout(() => lamp.classList.remove('coms-flick'), Math.max(0, FLICK_MIN_MS - (performance.now() - t0))));
}

/**
 * Gives the extras of the turret: the grille, its name (yellow: a label of the user), its RX pick and the badge.
 * Why: onPanel adds them.
 */
const stnExtra = (n: number) => {
  const name = names[`STN${n}`] ?? ''; // the turret's own name (not the line's, nor the M7880's)
  return `<div class="coms-grille" style="${box(9, 118, 93, 70)}" aria-hidden="true"></div>`
    // the C304 under the grille: the remote of its captioner, on the terminal (user, 2026-12-16)
    + c304Html(`stn${n}`, box(9, 67.5, 93, 56.5))
    // Yellow = the label of the user: click it to name the turret (user, 2026-12-09: "if its yellow you can change the
    // name"). It is its own name (STN n), not the name of its line.
    + screenTall(100, 127, 160, 118, name || `TURRET ${n}`, `M7886 turret ${n}${name ? `: ${name}` : ''} (click: name it)`, 16)
      .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="STN${n}" data-coms-max="16" role="button" tabindex="0"`)
    + rxHit('STN', n, 138, 117.5, 152, 105)
    // The messages of the production, below HEADSET (user, 2026-12-16: "big long dot matrix").
    + ancScreen(`stn${n}`, box(4, 18.5, SW - 4, 6), 20)
    // A piece of masking tape four rows tall over the badge (user, 2026-12-10: "the turret needs a 4 row piece of tape
    // as well").
    + numbers(92, 54, 157, 23, [''], `STN${n}.tape`).replace('class="coms-nums"', 'class="coms-nums coms-nums4"')
    + `<div class="coms-badge" style="${box(141, 4.6, 160, -1.2)}" aria-label="Ward-Beck Systems"><svg class="coms-badge-wbs" viewBox="0 0 74 22" aria-hidden="true"><path d="${WBS_LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></svg>`
    // The MXL theme shows the MXL logo (user, 2026-12-10: "in the turrets all MXL logos").
    + `<svg class="coms-badge-mxl" viewBox="0 0 74 22" aria-hidden="true"><rect x="1.5" y="1.5" width="71" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="37" y="16.6" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="900" letter-spacing="1" fill="currentColor">MXL</text></svg></div>`; // the logo, not lettering (user, 2026-12-09: "these need logos")
};

/** Gives the receiver of a panel (LINE n: line<n>; PNL n: pnl<n>; STN n: stn<n>). Why: the RX picks. */
const rxSlot = (k: Kind, n: number) => `${k.toLowerCase()}${n}` as RxSlot;
/** Gives the CUE input of a panel (LINE n: cue<n>; PNL n: pnlcue<n>; the turrets have no CUE). Why: the CUE picks. */
const cueSlot = (k: Kind, n: number) => (k === 'PNL' ? `pnlcue${n}` : `cue${n}`) as RxSlot;
/** The word for each kind on the title of a list. Why: the RX lists. */
const KIND_WORD: Record<Kind, string> = { LINE: 'LINE', PNL: 'PANEL', STN: 'TURRET' };
/**
 * Gives what the CUE of a line or panel sends: its own input, else PROGRAM (user, 2026-12-06: "the CUE is the input
 * for this user's panel"). Why: the CUE screen.
 */
const cueName = (k: Kind, n: number) => {
  const c = coms.s.rx[cueSlot(k, n)];
  return c?.flow ? (c.label || c.flow) : 'PROGRAM';
};
/**
 * Gives the CUE screen: what CUE sends. A click opens the list of inputs (a drop-down at the CUE, in place of the
 * RECEIVERS drawer). Why: each line and panel picks its CUE.
 */
const cueScreen = (k: Kind, n: number, x0: number, y0: number, x1: number, y1: number, width = 8) =>
  screen(x0, y0, x1, y1, [cueName(k, n).slice(0, width)], `CUE sends ${cueName(k, n)} (click: choose its input)`, width)
    .replace('class="coms-screen"', `class="coms-screen coms-pick" data-coms-pick="${cueSlot(k, n)}" role="button" tabindex="0"`);
/**
 * Gives the click area over the RX lamp and its name: a click opens the list of what this panel receives (user,
 * 2026-12-06: "this needs an input … it could be the sound card … or anything as a tx input"). Each panel has its
 * own (LINE n, PNL n, STN n). Why: the RX pick.
 */
const rxHit = (k: Kind, n: number, x0: number, y0: number, x1: number, y1: number) => {
  const rx = coms.s.rx[rxSlot(k, n)];
  return `<div class="coms-pick coms-rx-hit" data-coms-pick="${rxSlot(k, n)}" role="button" tabindex="0" style="${box(x0, y0, x1, y1)}" title="${esc(`RX: ${KIND_WORD[k]} ${n} receives ${rx?.flow ? (rx.label || rx.flow) : 'nothing'} (click: choose its input)`)}"></div>`;
};
/**
 * Gives each panel of its kind but this one, as crosspoint names. Why: the keys of a panel reach the others of its
 * kind.
 */
const others = (k: Kind, n: number) => LINES.filter((m) => m !== n).map((m) => `${k}${m}`);
/**
 * Gives the name of a panel on a key: its name, else what it receives (short), else its number. Why: the name
 * screens of the banks.
 */
const shortName = (k: Kind, m: number) => {
  const l = names[`${k}${m}`] ?? coms.s.rx[rxSlot(k, m)]?.label ?? '';
  // Max. 8 letters: two rows of 4 on the key (screen rows 2).
  const t = dmText(l).trim().replace(/\s+/g, ' ');
  return t ? t.slice(0, 9) : `${k[0]}${m}`;
};
/** Gives the top of a line's face: its yellow name screen, the CUE screen and the RX pick. Why: the M451 (its user's line). */
const topExtra = (n: number) => {
  const rx = coms.s.rx[`line${n}` as RxSlot];
  const input = coms.online ? (rx?.label || rx?.flow || '-') : 'NO TAP';
  const name = names[`LINE${n}`];
  // LINE n when nothing is received, not a lone dash (user, 2026-12-13: "ditto here big letters")
  return screen(2.5, M451_Y.name, 38.1, M451_Y.name - 5.4, [(name ?? (input === '-' ? `LINE ${n}` : input)).slice(0, 10)], `LINE ${n}${name ? ` ${name}` : ''} receives: ${input} (click: name it)`, 10, 'yellow')
    .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="LINE${n}" role="button" tabindex="0"`)
    + cueScreen('LINE', n, 14, M451_Y.cue + 2.6, 37.6, M451_Y.cue - 2.6)
    + rxHit('LINE', n, 6.4, M451_Y.lamp + 3, 15.4, M451_Y.lamp - 3);
};
/** Gives the screens and strips of the M494. Why: onPanel adds them. */
const m494Extra = (n: number) => {
  const rx = coms.s.rx[`line${n}` as RxSlot];
  const input = coms.online ? (rx?.label || rx?.flow || '-') : 'NO TAP';
  const name = names[`LINE${n}`];
  // LINE n when nothing is received, not a lone dash (user, 2026-12-13: "ditto here big letters")
  return screen(2.5, 125.5, 38.1, 120.5, [(name ?? (input === '-' ? `LINE ${n}` : input)).slice(0, 10)], `LINE ${n}${name ? ` ${name}` : ''} receives: ${input} (click: name it)`, 10, 'yellow')
    .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="LINE${n}" role="button" tabindex="0"`)
    // the page shown: its names screen (a tap steps to the next page), and its tape (the labels follow the page: the
    // tape of cell i is kept as LINE<n>.<page>.<j>, as when the pages were rows)
    + ((k) => screen(BC - PAGE_HW, PG.names0, BC + PAGE_HW, PG.names1, [0, 1, 2].map((j) => cellLabel('LINE', n, k * 3 + j)), '', 4, talkInks('LINE', n, [0, 1, 2].map((j) => k * 3 + j)), 2)
      + assignHits('LINE', n, k, BC - PAGE_HW, PG.names0, BC + PAGE_HW, PG.names1, true)
      + numbers(BC - PAGE_HW, PG.nums0, BC + PAGE_HW, PG.nums1, CELLS.slice(k * 3, k * 3 + 3).map((m) => (m === 'ALL' ? '' : String(m))), `LINE${n}.${k}`)
        .replace('class="coms-nums"', 'class="coms-nums coms-nums3"'))(keyPage(`LINE${n}`))
    + cueScreen('LINE', n, 14, CUE_Y + 2.6, 37.6, CUE_Y - 2.6)
    + rxHit('LINE', n, 6.4, 120, 15.4, 109);
};

/**
 * The M7888 SUPER PANEL: one user's panel over a rack (user, 2026-12-13: "make this new super panel"). Eight key
 * modules, each "6 assignments. so a group name at the top. a next and back. Then 2 then 2 then 2 talk and listen and
 * masking tape", and one module with the user's TALK, CUE and PROGRAM ("a global thing for this super panel user")
 * where the MATRIX jump was ("the talk and cue and program should replace the matrix button"). The user is a line
 * (LINE 1 by default; a tap on the LINE screen of the global module steps to the next). The M7887s went to a tab of
 * their own, MODULAR PANEL ("put the M7887 as a side thing called Modular panel").
 *
 * Cell i of the user's line: key module m (0-7), group g (0-1), place j (0-5) is cell (g * 8 + m) * 6 + j: the
 * first nine are the M7887's nine (its lines and ALL, assigned the same: web/keys.ts), the others are empty until
 * assigned (a click on the cell's red screen).
 * - SP_X: the centres of the two columns; SP_ROW: the tops of the three rows (red screen, keys, tape).
 */
// SP_KW × SP_KH: a key, always square like every key of the kit (user, 2026-12-13: "these should be square", "this
// style is always a square"); SP_SH: a key's red screen, two rows of four (user, 2026-12-13: "the dots
// need to be 2 rows of 4", "the keys need to be taller"); SP_UP / SP_LO: TALK's and LISTEN's centres below the
// screen's top; SP_T0 / SP_T1: the tape's top and bottom below it. SP_RING: the group row, sticky north at the height
// of every COMS module's top screen (125.5 … 120.5; user: "the group should be sticky north").
// Larger, with less round them (user, 2026-12-16: "larger less padding", "dividers can be over top"): the two screens of
// a row are one window from edge to edge, and the line between them is drawn on it (coms.css .coms-sp).
const SP_KH = 7.8, SP_KW = SP_KH, SP_SH = 14.2, SP_UP = 18.6, SP_LO = 26.8, SP_T0 = 31, SP_T1 = 38;
const SP_X = [10.6, 30.04], SP_ROW = [119.6, 81.3, 43], SP_RING = 123.4, SP_RX = [4.6, 36.04], SP_HW = 9.72, SP_MODS = 8, SP_GROUPS = 2, SP_PER = 6;
/**
 * The super panels: two of them, each its own user's line (user, 2026-12-13: "I would like a second super panel created
 * so there could be two of them"). Panel 0 keeps the keys it had (xtm.coms.super, SPM…, SP.…); panel 1 its own
 * (xtm.coms.super2, SP2M…, SP2.…). The two are never on the same line.
 */
const SP_PANELS = 2;
const SUPER_KEYS = ['xtm.coms.super', 'xtm.coms.super2'];
/** The prefix of super panel p's key pages and group names, and of its tapes. */
const spPre = (p: number) => (p ? 'SP2M' : 'SPM');
const spTape = (p: number) => (p ? 'SP2.' : 'SP.');
/** Gives the line of super panel p's user (1-8), kept in this browser; panel 1 is never on panel 0's line. */
const superLine = (p = 0): number => {
  let n = p + 1;
  try { const v = +(localStorage.getItem(SUPER_KEYS[p]!) ?? p + 1); if (v >= 1 && v <= LINES.length) n = v; } catch { /* the default */ }
  if (p && n === superLine(0)) n = n % LINES.length + 1;
  return n;
};
/** Keeps the line of super panel p's user. */
const setSuperLine = (p: number, n: number) => { try { localStorage.setItem(SUPER_KEYS[p]!, String(n)); } catch { /* only for this visit */ } };
/** Steps super panel p to the next line that the other panel is not on. */
const stepSuperLine = (p: number) => { let n = superLine(p); do n = n % LINES.length + 1; while (n === superLine(1 - p)); setSuperLine(p, n); };
/** Gives the super panel that is on line n (0 or 1). */
const spOfLine = (n: number) => (n === superLine(1) ? 1 : 0);
/** Gives the group that key module m of super panel p shows (0 or 1). */
const spGroup = (m: number, p = 0) => Math.min(SP_GROUPS - 1, keyPage(`${spPre(p)}${m + 1}`));
/** Gives the cell of key module m, group g, place j. */
const spCell = (m: number, g: number, j: number) => (g * SP_MODS + m) * SP_PER + j;
/**
 * Gives the TALK and LISTEN keys of cell i of line n, TALK over LISTEN, each as wide as the column (user, 2026-12-13:
 * "stack the talk and listen, use the horizontal space up as best as we can, no border around the keys"); `y` is the
 * row's screen top. An empty cell has keys that do nothing.
 */
const spKeys = (n: number, i: number, cx: number, y: number): PanelItem[] => {
  const up = y - SP_UP, lo = y - SP_LO;
  const wide = (it: PanelItem): PanelItem => ({ ...it, d: SP_KH, w: SP_KW } as PanelItem);
  if (i < CELLS.length || keyTarget(`LINE${n}`, i)) return cellKeys('LINE', n, i, cx, up, lo, SP_KH).map(wide);
  return [{ kind: 'push', key: `none_${i}`, label: `KEY ${i + 1}: not assigned`, at: [cx, up], d: SP_KH, w: SP_KW, colour: 'black' },
    { kind: 'push', key: `none_${i}`, label: `KEY ${i + 1}: not assigned`, at: [cx, lo], d: SP_KH, w: SP_KW, colour: 'black' }];
};
/** Gives what cell i of line n says on its red screen. */
const spLabel = (n: number, i: number) => (i < CELLS.length || keyTarget(`LINE${n}`, i) ? cellLabel('LINE', n, i) : '-');
/** Gives the panel of key module m of the super panel (line n). */
const m7888Keys = (n: number, m: number, p = 0): Panel => {
  const g = spGroup(m, p);
  return {
    w: 40.64, top: 128, bottom: 4,
    items: [
      ...[0, 1, 2, 3, 4, 5].flatMap((j) => spKeys(n, spCell(m, g, j), SP_X[j % 2]!, SP_ROW[Math.floor(j / 2)]!)),
      { kind: 'push', key: 'page_back', label: 'BACK: the other group of keys', at: [SP_RX[0]!, SP_RING], d: RING_D, colour: 'black' },
      { kind: 'push', key: 'page_next', label: 'NEXT: the other group of keys', at: [SP_RX[1]!, SP_RING], d: RING_D, colour: 'black' },
    ],
  };
};
/** Gives the lamps of a key module's BACK and NEXT: lit when its other group has a key that is in. */
const spLamps = (n: number, m: number, vals: Record<string, number | boolean>, p = 0) => {
  const g = 1 - spGroup(m, p);
  const live = [0, 1, 2, 3, 4, 5].some((j) => spKeys(n, spCell(m, g, j), 0, 0).some((it) => it.kind === 'push' && vals[it.key] === true));
  return { page_back: live, page_next: live };
};
/** Gives the group screen, the cells' red screens and the tapes of key module m. */
const m7888KeysExtra = (n: number, m: number, p = 0) => {
  const g = spGroup(m, p), gid = `${spPre(p)}${m + 1}.${g}`, grp = names[gid] ?? `GROUP ${g * SP_MODS + m + 1}`;
  // green while a TALK key of the group is open; each key's own screen green while its TALK key is
  return screen(8.5, SP_RING + 2.9, 32.14, SP_RING - 2.9, [grp.slice(0, 8)], `${grp} (click: name this group)`, 8, talkInk('LINE', n, [0, 1, 2, 3, 4, 5].map((j) => spCell(m, g, j))))
    .replace('class="coms-screen"', `class="coms-screen coms-name" data-coms-name="${gid}" data-coms-max="8" role="button" tabindex="0"`).replace('class="coms-screen ', 'class="coms-screen coms-sp1 ')
    + [0, 1, 2, 3, 4, 5].map((j) => {
      const i = spCell(m, g, j), cx = SP_X[j % 2]!, yt = SP_ROW[Math.floor(j / 2)]!;
      return screen(cx - SP_HW, yt, cx + SP_HW, yt - SP_SH, [spLabel(n, i).slice(0, 8)], '', 4, talkInk('LINE', n, [i]), spLabel(n, i).length > 4 ? 2 : 1)
        .replace('class="coms-screen"', `class="coms-screen coms-pick coms-assign coms-sp${j % 2 ? ' coms-sp-r' : ''}" data-coms-assign="LINE${n}:${i}" role="button" tabindex="0" aria-haspopup="listbox"`)
        .replace(/title="[^"]*"/, `title="${esc(`KEY ${i + 1}: ${spLabel(n, i)} (click: assign this key)`)}"`)
        + numbers(cx - 9.2, yt - SP_T0, cx + 9.2, yt - SP_T1, [''], `${spTape(p)}${i}`);
    }).join('');
};
/** The user's line in the M451: line n's TALK and CUE levels, CUE and its PROGRAM, NDI, RX and TX. Its keys stay M7888.<n>'s. */
const m451Line = (n: number): Panel => {
  // the M494's own parts, each moved by its height in the M451
  const dy = (y: number) => (y > LAMP_Y - 1 ? M451_Y.lamp - LAMP_Y : y < CUE_Y + 1 ? M451_Y.cue - CUE_Y : M451_Y.knob - KNOB_Y);
  return { w: 40.64, top: 128, bottom: 4, items: m494Panel(n).items.filter((it) => 'at' in it && it.at[1] >= 84).map((it) => ({ ...it, at: [(it as { at: [number, number] }).at[0], (it as { at: [number, number] }).at[1] + dy((it as { at: [number, number] }).at[1])] }) as PanelItem) };
};
/** Gives the screens of the user's line in the M451: the line's name and CUE, the LINE step screen. */
const m451LineExtra = (n: number, p = 0) => topExtra(n)
  + screen(2.5, M451_Y.line, 38.1, M451_Y.line - 4.6, [`LINE ${n}`], `Super panel ${p + 1} is LINE ${n}'s (click: the next line)`, 8)
    .replace('class="coms-screen"', `class="coms-screen coms-pick" data-coms-super="${p}" role="button" tabindex="0"`);
/** The M5040R of the intercom: the log of every message over the way to the MATRIX. Why: the place that the M451 freed. */
const ANC_LOG_PANEL: Panel = { w: 40.64, top: 128, bottom: 4, items: [] };
const ancLogExtra = () => ancLogHtml(box(1.2, 126.5, 39.44, 15))
  + `<button type="button" class="wbs-key coms-jump-key coms-jump-mini" data-coms-jump="${SP_PANELS + 1}" title="To the Talk Crosspoints">MATRIX →</button>`;
/** Puts panel `b` on panel `a`, its lamps under the module id `mod`. Why: the M451 has the user's line on its face. */
const joinPanels = (a: string, b: string, mod: string) => a.replace(/<\/div>$/, `<div data-coms-lamps="${mod}" style="display:contents">${b.replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '')}</div></div>`);

/** The number of inputs of an IFB's INTERRUPT ORDER. Why: the Tap's IFB_ORDER. */
const IFB_ORDER = 5;
/** The IFB's DOWN knob: how far the program goes down. Why: IFB_PANEL. */
const DEPTH = knob('depth_db', 'DOWN', 48, -40, 0, [[-40, '−40'], [-24, '−24'], [-12, '−12'], [0, '0']]);
/** Gives the y of interrupt input j. Why: IFB_PANEL. */
const orderY = (j: number) => 115 - j * 10;
/**
 * The headphone interrupt (user, 2026-12-04: "this needs 5 inputs for interrupt order … this is a gate that opens …
 * interrupt order not just interrupt from"): the INTERRUPT ORDER, five inputs, each a gate (its lamp lit while
 * open); the first open one in the order is heard. Each is a red screen; a click or a right click sets it. Then how
 * far the program goes DOWN, and the INTERRUPT lamp. Why: the IFB face.
 */
const IFB_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    { kind: 'text', at: [20.3, 124], s: 'INTERRUPT ORDER', size: 2 },
    ...Array.from({ length: IFB_ORDER }, (_, j): PanelItem[] => [
      { kind: 'text', at: [4.2, orderY(j) - 0.8], s: String(j + 1), size: 2.6 },
      { kind: 'led', label: `gate ${j + 1} open`, at: [9.2, orderY(j)], colour: 'green', meter: `open${j}` },
    ]).flat(),
    DEPTH, { kind: 'text', at: [20.3, 38.5], s: 'PROGRAM DOWN', size: 2.1 },
    // INTERRUPT is a big square lamp, like the M490's CH ON (user, 2026-12-04: "interrupt larger square with radius
    // button").
    { kind: 'led', label: 'interrupting', at: [20.3, 22], colour: 'amber', meter: 'keyed', size: 11, square: true }, { kind: 'text', at: [20.3, 13.5], s: 'INTERRUPT', size: 2.1 },
    // The RETURN (user, 2026-12-08: "Each IFB needs a return"): lit while the talkback of the talent comes back.
    { kind: 'led', label: 'return', at: [35.5, 22], colour: 'green', meter: 'ret' }, { kind: 'text', at: [35.5, 17.5], s: 'RET', size: 1.8 },
  ],
};
/**
 * Gives the name of an interrupt input for its screen: TB 1, PARTY, LINE 3, the router's names. Why: the order
 * screens.
 */
const inputName = (v: string) => (!v ? '-' : ROUTER_NAME[v] ?? (v === 'TALK' ? 'TALK' : v === 'PROGRAM' ? 'PROGRAM' : nice(v)));
/**
 * Gives the order of an IFB. From a Tap before the order: its one bus first and the other buses after. Why: the
 * order screens.
 */
const orderOf = (n: number): string[] => {
  const f = coms.s.ifb[n - 1];
  return f?.order ?? (f ? [f.bus, ...BUSES.filter((b) => b !== f.bus)] : []);
};
/**
 * Gives the five order screens, each one that can be set (data-coms-order="n:j"); the one that is heard glows. Why:
 * IFB_PANEL's extras.
 */
const ifbOrder = (n: number) => {
  const f = coms.s.ifb[n - 1];
  const order = orderOf(n);
  return Array.from({ length: IFB_ORDER }, (_, j) => {
    const v = order[j] ?? '';
    const y = orderY(j);
    return screen(13, y + 2.6, 37.6, y - 2.6, [inputName(v)], `${j + 1}: ${inputName(v)} (click or right click: assign)`, 8)
      .replace('class="coms-screen"', `class="coms-screen coms-order${f?.live === j + 1 ? ' coms-live' : ''}" data-coms-order="${n}:${j}" role="button" tabindex="0" aria-haspopup="listbox"`);
  }).join('');
};
/**
 * Gives what an interrupt can be: the buses, the M451's talk and the program, the lines, the router's transmitters.
 * Why: the list of an order screen.
 */
const orderChoices = (): DotChoice[] => {
  const all = coms.s.ifb_inputs?.length ? coms.s.ifb_inputs : [...BUSES, ...SOURCES];
  return [{ value: '', label: '- none -' }, ...all.map((v): DotChoice => ({
    value: v, label: inputName(v),
    group: BUSES.includes(v) ? 'BUSES' : v.startsWith('LINE') ? 'INTERCOM LINES' : v.startsWith('PNL') ? 'PANELS' : v.startsWith('STN') ? 'TURRETS' : v.startsWith('MXL67') ? 'ROUTER' : 'M451',
  }))];
};

/** The x of the two VUs of a TEST VU module. Why: testPanel and testExtra. */
const TEST_X = [11, 29.6];
/**
 * The size of each VU: the M467's 22 × 80 mm on a 55.49 mm panel, scaled to this 40.64 mm one; under the screen that
 * names it. Why: the user asked for it (user, 2026-12-05: "these vertical meters should always be the same size as
 * the M467").
 */
const M467_VU = vuSize(40.64);
/**
 * Gives TEST VU module m: its two VUs read test points 2m and 2m + 1 (the second module's are VU 3 and 4, not 1 and
 * 2 again). Why: the TEST VU face.
 */
const testPanel = (m: number): Panel => ({
  w: 40.64, top: 128, bottom: 4,
  items: TEST_X.map((x, j): PanelItem => ({ kind: 'vu', at: [x, 116 - M467_VU[1] / 2], w: M467_VU[0], h: M467_VU[1], meter: `test${m * 2 + j}` })),
});
/** Gives the screens of TEST VU module m: what each VU reads. Why: onPanel adds them. */
const testExtra = (m: number) => TEST_X.map((x, j) => {
  const i = m * 2 + j;
  // The two names are stacked, each a full-width line of 16 across the 1.6" face (user, 2026-12-10: "USE THE SPACE";
  // "stack these and make the dot matrix full width"): the left VU's at the top, the right VU's at the bottom (user,
  // 2026-12-12: "stack one at the top and one at the bottom").
  const [y0, y1] = j ? [9.8, 6] : [125.6, 121.8];
  return screen(1.4, y0, 39.24, y1, [testName(testOn[i]!)], `VU ${i + 1}: ${testName(testOn[i]!)} (click: pick what it reads)`, 16, 'red', 1)
    .replace('class="coms-screen"', `class="coms-screen coms-test" data-coms-test="${i}" role="button" tabindex="0" aria-haspopup="listbox"`);
}).join('');

/**
 * Gives a knob, its value and what a turn sends, by module and key. Why: drag, wheel and turn work on each knob the
 * same way.
 */
function knobOf(mod: string, key: string): { k: PanelKnob; get: () => number; set: (v: number) => void } | null {
  const s = coms.s;
  if (mod === 'M451' && key === 'threshold_db') return { k: THRESHOLD, get: () => s.threshold_db, set: (v) => coms.set({ threshold_db: v }) };
  if (mod === 'M451' && key === 'level_db') return { k: LEVEL, get: () => s.level_db, set: (v) => coms.set({ level_db: v }) };
  const line = /^(M494|M7880|M7888)\.(\d)$/.exec(mod);
  if (line) {
    const dst = `${line[1] === 'M7880' ? 'PNL' : 'LINE'}${line[2]}`, src = key === 'talk_db' ? 'TALK' : 'PROGRAM';
    return { k: lineKnob(key, key === 'talk_db' ? 'TALK LEVEL' : 'CUE LEVEL', 0), get: () => coms.xp(src, dst).db, set: (v) => coms.set({ xp: { src, dst, db: v } }) };
  }
  const stn = /^M7886\.(\d)$/.exec(mod);
  if (stn && key === 'dim_db') {
    const n = +stn[1]!;
    return { k: STN_DIM, get: () => s.stn[n - 1]?.dim_db ?? -20, set: (v) => coms.set({ stn: { n, dim_db: v } }) };
  }
  if (stn && (key === 'spk_db' || key === 'hs_l_db' || key === 'hs_r_db')) {
    const n = +stn[1]!, label = key === 'spk_db' ? 'SPEAKER LEVEL' : key === 'hs_l_db' ? 'HEADSET L' : 'HEADSET R';
    return { k: lineKnob(key, label, 0), get: () => s.stn[n - 1]?.[key] ?? 0, set: (v) => coms.set({ stn: { n, [key]: v } }) };
  }
  const ifb = /^IFB(\d)$/.exec(mod);
  if (ifb && key === 'depth_db') { const n = +ifb[1]; return { k: DEPTH, get: () => s.ifb[n - 1]?.depth_db ?? -24, set: (v) => coms.set({ ifb: { n, depth_db: v } }) }; }
  return null;
}

/** The meters' tapes (Compressor.WBSps.ca M466M: xtm.meters). Why: an M466M keeps the tape it already has. */
const meterTapes = tapeStore('xtm.meters');
/**
 * The tapes down a turret's rack, in the order of the signal: the turret, its M755 TALLY, the M462B EQ, the M466M
 * meter (the M467 and M466 have no room for one). Why: fed().
 */
const turretTapes = (n: number): [TapeStore, string][] => [
  [tapes, `STN${n}.tape.0`], [tapes, `M755.${n}.0`], [tapes, `M462B.${40 + n}.tape`], [meterTapes, `M466M.${40 + n}`],
];
/**
 * Gives what the tape at place `at` of turret n's rack says when nothing is written on it: the nearest written tape
 * above it in the signal (else the turret's name), with ~ before it.
 *
 * Why: the user asked for it (user, 2026-12-12: "the signal should flow from the announcer turret.... and trickle
 * downward", "preceded with ~", "~Turret feeds this and this ~ then inherits it"). A name written on the turret
 * shows on every module of its rack; a module with its own writing feeds the ones below it.
 */
/**
 * Gives the colour that the tape at place `at` of turret n's rack inherits: the colour of the nearest coloured tape
 * above it in the signal (undefined: plain masking tape).
 *
 * Why: the label is a coloured label that travels (user, 2026-12-12: "clearly making it a colours label that
 * transfers").
 */
const fedCol = (n: number, at: number): string | undefined => {
  let c: string | undefined;
  for (const [store, id] of turretTapes(n).slice(0, at)) if (store.col[id]) c = store.col[id];
  return c;
};
/**
 * Gives the tape of each turret for the Tap's transmitters: its voice (wbs-coms-mic<n>) and what it hears
 * (wbs-coms-stn<n>) carry the turret's tape (text and colour) in their SDP (a=x-wbs-tape).
 *
 * Why: the label travels with the stream (user, 2026-12-12: "the masking tape of the SDP should also travel").
 */
const turretSdpTapes = (): Record<string, { text: string; col: string }> => Object.fromEntries(LINES.flatMap((n) => {
  const t = coms.s.stn[n - 1];
  const text = fed(n, 1).slice(1), col = fedCol(n, 1) ?? '';
  return [t?.mic_flow ?? `wbs-coms-mic${n}`, t?.flow ?? `wbs-coms-stn${n}`].map((f) => [f, { text, col }]);
}));
const fed = (n: number, at: number): string => {
  let t = names[`STN${n}`] || `TURRET ${n}`;
  for (const [store, id] of turretTapes(n).slice(0, at)) if (store.text[id]) t = store.text[id]!;
  return `~${t.replace(/^~+/, '')}`;
};
/**
 * Gives an insert face with the masking tape of turret n's rack in the gap above its IN row (as on the console's
 * EQs). Why: the EQ of the chain shows who it is for.
 */
const turretTaped = (f: InsertFace, n: number, at: number): InsertFace => {
  const p = f.panel!, [store, id] = turretTapes(n)[at]!;
  return {
    ...f, tapes: store, tapeMax: 16,
    panel: { ...p, items: [...p.items, { kind: 'html', key: 'tape', at: [p.w / 2, inY(p) + 9], w: p.w - 8 }] },
    html: (s) => ({ ...(f.html?.(s) ?? {}), tape: maskingTape(store, id, fed(n, at), { cls: 'ir-tape', col: fedCol(n, at) }) }),
  };
};
/**
 * Gives the mic chain of turret n (the Tap's COMS chain_module): gate, EQ, compressor and its meter; ids M467.<40+n>
 * … Why: each turret's InsertRack.
 */
const chainFaces = (n: number): InsertFace[] => [
  { ...M467, id: `M467.${40 + n}` }, turretTaped({ ...M462B, id: `M462B.${40 + n}` }, n, 2), { ...M466, id: `M466.${40 + n}` },
  m466m(`M466.${40 + n}`, { store: meterTapes, id: `M466M.${40 + n}`, fallback: () => fed(n, 3), col: () => fedCol(n, 3) }),
];
/** Tells if an event is on a turret's chain. Why: its own rack (InsertRack) handles it, not the INTERCOM. */
const onChain = (e: Event | Element): boolean => !!((e instanceof Element ? e : e.target) as Element | null)?.closest?.('.coms-chain');

/**
 * The modules that a view draws: the COMS rack (M451, lines, MATRIX), or the IFBs (in the Monitoring rack). Why: one
 * view serves both racks.
 */
export interface ComsViewOptions { part?: 'coms' | 'ifb' }

/**
 * The view of the COMS rack (or of the IFBs): it draws the modules, follows the Tap, and sends the user's changes.
 * Why: src/app.ts mounts it on the INTERCOM tab and in the Monitoring rack.
 */
export class ComsView {
  /** True while a knob or a level is in the hand. Why: render() does not replace that element. */
  private dragging = false;
  /** The client's reply count that the lamps last drew from. Why: paint() runs only when it changes. */
  private stamp = -1;
  /** The rack element that the lamps last drew on. Why: paint() runs again after the rack is drawn again. */
  private drawn: Element | null = null;
  /**
   * The mic chain of each turret: its own element (display: contents), kept across draws, with its rack driving it.
   * Why: the chains keep their state.
   */
  private chains: HTMLElement[] = [];
  /** The rack of each chain. Why: it draws again when the names fed down from its turret change (fed()). */
  private chainRacks: InsertRack[] = [];
  /** The names fed down the chains when they last drew. Why: redraw the chains only when these change. */
  private fedDrawn = '';
  /** The tapes last sent to the Tap for the SDPs. Why: send only on a change. */
  private sdpTapes = '';
  /**
   * The turrets whose chain shows the deep settings of a module. Why: the turret makes way for them (the first place
   * of its rack).
   */
  private deepChain = new Set<number>();
  /** Each turret as last drawn. Why: it is kept while the deep settings of its chain stand in its place. */
  private stnParts: string[] = [];
  /** Makes the view on an element. Why: build() then draws it. */
  constructor(private el: HTMLElement, private opts: ComsViewOptions = {}) {}

  /**
   * Wires the view: lazy polls and draws while it shows, the chains of the turrets, the clicks, keys, picks, drags
   * and wheel, the API hover and the frame loop. Why: the host calls it once.
   */
  build(): this {
    installKnobDefs();
    // Lazy: poll and draw only while on screen. The IFBs' element is display: contents and has no box, so watch the bay
    // of its rack.
    const seen = (this.opts.part === 'ifb' ? this.el.parentElement : null) ?? this.el;
    // Draw when on screen, else once when it next shows (#66: a hidden INTERCOM drew again on each poll of the racks).
    let owed = false;
    const due = () => { if (isShown(seen)) this.render(); else owed = true; };
    // On show: draw what it owes, or when it was not drawn with the current zone names. (A draw that was skipped under
    // a
    // label being written or a knob in the hand owes nothing; the zone names of the place can have come then.)
    onShown(seen, (on) => { if (on && (owed || this.zonesDrawn !== zonesNow())) { owed = false; this.render(); } });
    coms.onChange(due);
    // the tapes, names and key assignments that another window or machine wrote (the STATEBASE)
    onState((k) => /^xtm\.(coms|meters)\.tape|^xtm\.coms\.(keys|names)$/.test(k), due);
    onPanels(due); // a line moved out to its own window, or back
    coms.watch(seen);
    if (this.opts.part !== 'ifb') { captioner.watch(seen, this.el, () => paintCaptions(this.el)); ancPanels.watch(seen, this.el); if (!PANEL) ancLog.watch(seen, this.el); }
    racks.onChange(due); // the flows the receivers offer
    addEventListener('xtm-coms-zones', due); // the place's loudspeaker zones named (the MATRIX's ZONE columns)
    racks.watch(seen);
    // The chains of the turrets (not in the IFBs of the Monitoring rack, and not in the window of a panel alone).
    if (this.opts.part !== 'ifb' && !PANEL) {
      this.chains = LINES.map((n) => {
        const c = document.createElement('div');
        c.className = 'coms-chain';
        c.dataset.comsChain = String(n);
        this.chainRacks[n - 1] = new InsertRack(c, chainFaces(n), 'TR', { seen, rack: n, places: 4, deepBreak: n === 1 ? 'page' : 'rack',
          onDeep: (id) => { if (id) this.deepChain.add(n); else this.deepChain.delete(n); this.hideTurrets(); } }).build();
        return c;
      });
    }
    this.render();
    this.el.addEventListener('click', (e) => {
      if (onChain(e)) return;
      // under the bottom screw (user, 2026-12-06: "click the screw to 'Get to the bottom of that'"): the line alone in
      // its own window
      const po = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-popout]');
      if (po) { e.preventDefault(); popOutPanel(po.dataset.comsPopout!, coms.online); return; }
      if (this.messages(e) || pressCaptions(e)) return;
      if (!this.tape(e) && !this.assign(e) && !this.order(e) && !this.test(e) && !this.rename(e) && !this.pickInput(e)) this.click(e); });
    this.el.addEventListener('contextmenu', (e) => {
      if (onChain(e)) return;
      // a hold on the M7887's screen opened its list already (a finger's long press also sends contextmenu)
      if ((e.target as HTMLElement).closest('[data-coms-page]') && performance.now() < this.heldUntil) { e.preventDefault(); return; }
      if (!this.assign(e, true) && !this.order(e)) this.test(e);
    });
    // TALKBACK from the keyboard: open while Space / Enter is held
    const tbKey = (e: KeyboardEvent, on: boolean) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-key="talkback"][data-ir-mod^="M7886."]');
      if (!b || (e.key !== ' ' && e.key !== 'Enter')) return false;
      e.preventDefault();
      if (!e.repeat && coms.online) { coms.set({ stn: { n: +b.dataset.irMod!.slice(6), talkback: on } }); b.classList.toggle('active', on); }
      return true;
    };
    this.el.addEventListener('keyup', (e) => { tbKey(e, false); });
    this.el.addEventListener('keydown', (e) => { if (tbKey(e, true)) return; if ((e.key === 'Enter' || e.key === ' ') && (this.messages(e) || pressCaptions(e))) return; if (!onChain(e) && (e.key === 'Enter' || e.key === ' ') && !this.assign(e) && !this.order(e) && !this.pickInput(e)) this.rename(e); });
    this.el.addEventListener('change', (e) => {
      if (onChain(e)) return;
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-coms-rx]');
      if (t) coms.set({ rx: { [t.dataset.comsRx!]: t.value } });
    });
    this.el.addEventListener('dblclick', (e) => {
      if (onChain(e)) return;
      const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
      if (x) coms.set({ xp: { src: x.dataset.src!, dst: x.dataset.dst!, db: 0 } });
    });
    this.el.addEventListener('pointerdown', (e) => { if (!onChain(e)) { this.hold(e); this.drag(e); } });
    this.el.addEventListener('wheel', (e) => { if (!onChain(e)) this.wheel(e); }, { passive: false });
    registerApiHover((el) => this.apiOf(el));
    // lazy: a frame loop only while on screen, and it draws only when the TAP said something new (or the rack was drawn
    // again)
    shownFrames(seen, () => {
      this.vanes();
      if (coms.stamp === this.stamp && this.el.firstElementChild === this.drawn) return;
      this.stamp = coms.stamp;
      this.drawn = this.el.firstElementChild;
      this.paint();
    });
    return this;
  }

  /**
   * Gives the receiver pick of a slot: a <select> of the flows (not the COMS outputs), with a lost flow kept. Why:
   * each receiver drawer.
   */
  private pick(slot: RxSlot, name: string): string {
    const cur = coms.s.rx[slot]?.flow ?? '', lbl = coms.s.rx[slot]?.label ?? '';
    const { attr, opts } = flowOptions('coms', (x) => x.id.startsWith('wbs-coms-'), cur, { title: (x) => `${x.domain} · ${x.channels} ch · ${x.rate / 1000} kHz` });
    const lost = cur && !racks.flows.some((x) => x.id === cur) ? `<option value="${esc(cur)}" selected>${esc(lbl || cur)}</option>` : '';
    return `<select class="ir-rx-pick"${attr} data-coms-rx="${slot}"${slot.startsWith('ifb') ? ' data-dm-rows="2"' : ''} aria-label="${esc(`${name} receives`)}"${coms.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs the INTERCOM"'}><option value="">${coms.online ? `${name} —` : 'no TAP'}</option>${lost}${opts}</select>`;
  }

  /**
   * Gives one module in its slot: the receivers in the bottom screw's drawer (or, for an IFB in the Monitoring rack,
   * on its face), the face, POP OUT and MOVED. `label` is its stored name when the number on the face is newer: the
   * tallies (IS-07, LOGIC) are kept under the aria-label (ifb/IFB 1 Headphone Interrup/KEYED). Why: each module of
   * the rack.
   */
  private slot(hat: string, mod: string, model: string, does: string, face: string, units = 1, label = `${model} ${does}`): string {
    // without the TAP: drawn in colour all the same, nothing lit (user, 2026-12-04); the receivers say 'no TAP'
    const dim = coms.online ? '' : ' ir-idle';
    // in the Monitoring rack an IFB is a module like the M475As beside it: its program receiver on its face, at the top
    if (this.opts.part === 'ifb') {
      return `<section class="wbs-mod ir-mod coms-mod coms-ifb" data-coms="${mod}" aria-label="${esc(label)}" title="${esc(`${model} ${label}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-rx coms-rx">${hat}</div>
        <div class="wbs-mod-grp ir-panel-grp${dim}">${face}</div>
      </section>`;
    }
    // the receivers hidden in the module's bottom screw, as on the insert racks (src/modules/insert-rack.ts)
    // no receivers (the TEST VUs): no drawer, no screw to open one
    return `<div class="ir-slot coms-slot${hat ? rxSlotOpen(`coms.${mod}`) : ''}" data-rack-units="${units}">${hat ? `
      <div class="wbs-mod-grp ir-rx coms-rx" data-title="RECEIVERS">${hat}${(model === 'M7887' || model === 'M7886') && !PANEL ? `
        <button type="button" class="coms-popout" data-coms-popout="${mod}" title="${esc(`${mod} alone in its own window, at its own address (…/${mod})`)}">POP OUT</button>` : ''}</div>${rxScrew(`coms.${mod}`, coms.online ? `${model} receivers` : 'needs the Ward-Beck Audio Tap')}` : ''}
      <section class="wbs-mod ir-mod coms-mod" data-coms="${mod}" aria-label="${esc(label)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-panel-grp${dim}">${face}</div>${!PANEL && panelOut(mod) ? `
        <a class="coms-moved" href="${esc(panelUrl(mod, coms.online))}" data-coms-popout="${mod}" title="${esc(`${mod} is out in its own window: bring it forward`)}"><b>MOVED</b><span>${esc(panelUrl(mod, coms.online).replace(/^https?:\/\//, ''))}</span></a>` : ''}
      </section></div>`;
  }

  /** Handles a touch on a message screen: it opens the history and the reply. Gives true when it handled the event. */
  private messages(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-anc]');
    if (!sc) return false;
    e.preventDefault();
    const id = sc.dataset.comsAnc!, n = id.slice(3);
    openAnc(sc, names[`${id.startsWith('stn') ? 'STN' : 'PNL'}${n}`] || `${id.startsWith('stn') ? 'TURRET' : 'PANEL'} ${n}`);
    return true;
  }

  /**
   * Handles a click on the CUE screen or the RX lamp: it opens the list of inputs (the sound cards first, then each
   * MXL flow) and sets the pick. Gives true when it handled the event. Why: each panel picks its inputs.
   */
  private pickInput(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-pick]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    if (dotMenuOpenFrom(sc)) { closeDotMenu(); return true; }
    if (!coms.online) return true;
    const slot = sc.dataset.comsPick as RxSlot, cue = /cue\d$/.test(slot);
    const cur = coms.s.rx[slot]?.flow ?? '';
    const choices: DotChoice[] = [
      { value: '', label: cue ? 'PROGRAM' : '- none -' },
      // ungrouped, so it opens as the STREAM MANAGER: families, and type to filter (user, 2026-12-09: "this program
      // should be a search list with filter")
      ...(coms.s.hw_inputs ?? []).map((h): DotChoice => ({ value: h.id, label: `SOUND CARD ${h.label}` })),
      ...racks.flows.filter((x) => !x.id.startsWith('wbs-coms-')).map((x): DotChoice => ({ value: x.id, label: `${x.label} (${x.channels})`, title: `${x.channels} ch · ${x.rate / 1000} kHz` })),
    ];
    if (cur && !choices.some((c) => c.value === cur)) choices.push({ value: cur, label: coms.s.rx[slot]?.label || cur });
    // its title: whose input it is (LINE 3 RX, PANEL 3 CUE, TURRET 3 MIC)
    const [, w = '', n = ''] = /^([a-z]+?)(?:cue)?(\d)$/.exec(slot.startsWith('cue') ? `line${slot.slice(3)}` : slot) ?? [];
    const who = { line: 'LINE', pnl: 'PANEL', stn: 'TURRET' }[w] ?? w.toUpperCase();
    openDotMenu(sc, choices, cur, (v) => coms.set({ rx: { [slot]: v } }), undefined, `${who} ${n} ${cue ? 'CUE' : w === 'stn' ? 'MIC' : 'RX'}`);
    return true;
  }

  /**
   * Handles a click on the tape of a strip: write, colour or draw on it in place (src/modules/masking-tape.ts).
   * Gives true when it handled the event. Why: the user labels the keys.
   */
  private tape(e: Event): boolean {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.coms-tape[data-mtape]');
    if (!t) return false;
    e.preventDefault();
    e.stopPropagation();
    editTape(t, tapes, () => this.render(), t.closest('.coms-nums4') ? 48 : 24);
    return true;
  }

  /**
   * Handles a click on a yellow name screen: the dot keyboard names the endpoint. Gives true when it handled the
   * event. Why: yellow = a label of the user.
   */
  private rename(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-name]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    const max = sc.dataset.comsMax ? +sc.dataset.comsMax : PANEL === `M494.${sc.dataset.comsName!.slice(4)}` ? 16 : 10;
    // Each kind has its own names (LINE n the M494, PNL n the M7880, STN n the M7886). Ctrl+← / → (or Ctrl+Enter) goes
    // to the next of the same kind.
    const [, kind = 'LINE'] = /^([A-Z]+)\d+$/.exec(sc.dataset.comsName!) ?? [];
    const what: Record<string, string> = { LINE: 'LINE', PNL: 'M7880 PANEL', STN: 'M7886 TURRET' };
    // an M7888's group name (SP<n>.<group>): its own title, no neighbour
    const grp = /^SP(2?)M(\d+)\.(\d+)$/.exec(sc.dataset.comsName!);
    const kb = (d: string): DotKeyboard => ({ title: grp ? `SUPER PANEL ${grp[1] ? 2 : 1} GROUP ${+grp[3]! * SP_MODS + +grp[2]!}` : `${what[kind] ?? kind} ${d.slice(kind.length)}`, value: names[d] ?? '', max,
      // T9 offers the names on the panels first: the lines' names and what they receive
      words: [...Object.values(names), ...Object.values(coms.s.rx).map((r) => r?.label ?? '')].filter(Boolean) as string[], done: (v) => { setName(d, v); this.render(); },
      neighbour: (dir) => { if (grp) return null; const n = +d.slice(kind.length) + dir; return n >= 1 && n <= LINES.length ? kb(`${kind}${n}`) : null; } });
    openDotKeyboard(kb(sc.dataset.comsName!));
    return true;
  }

  /**
   * Handles a click on a key cell's name screen of a line or panel: it opens the list of what the cell can be and
   * assigns it (web/keys.ts). Gives true when it handled the event.
   *
   * Why: any key can be given a new line, panel, turret or talk-back bus (user, 2026-12-12). It needs no TAP: the keys
   * then work the crosspoints of the assignment.
   */
  private assign(e: Event, menu = false): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-assign]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    if (sc.dataset.comsPage && !menu) {
      // the M7887's screen: a tap steps to the next page (the click after a hold opened the list does not)
      if (performance.now() < this.heldUntil) return true;
      if (dotMenuOpenFrom(sc)) { closeDotMenu(); return true; }
      const panel = sc.dataset.comsPage;
      setKeyPage(panel, pageStep(keyPage(panel), 1));
      this.render();
      return true;
    }
    if (dotMenuOpenFrom(sc)) { closeDotMenu(); return true; }
    const [panel = '', ci = '0'] = sc.dataset.comsAssign!.split(':');
    const i = +ci, k: Kind = panel.startsWith('PNL') ? 'PNL' : 'LINE', n = +panel.slice(k.length), m = CELLS[i];
    const def = m === undefined ? 'NOTHING' : m === n ? 'PARTY + TALK' : m === 'ALL' ? 'ALL' : nice(`${k}${m}`);
    const choices: DotChoice[] = [
      { value: '', label: `${def} (default)` },
      { value: 'ALL', label: `ALL ${k === 'PNL' ? 'PANELS' : 'LINES'}`, group: 'ALL' },
      ...DEST_GROUPS.flatMap(([g, ds]) => ds.filter((x) => x !== panel).map((x): DotChoice => ({ value: x, label: nice(x), group: g === 'TB' ? 'TALK BACK' : g, title: `${nice(x)}${whatIs(x)}` }))),
    ];
    openDotMenu(sc, choices, keyTarget(panel, i) ?? '', (v) => { setKeyTarget(panel, i, v); this.render(); }, undefined, `${k === 'PNL' ? 'PANEL' : 'LINE'} ${n} KEY ${i + 1}`);
    return true;
  }

  /** Until when a click on a paged screen is the end of a hold (it opened the list) and not a tap. Why: hold(). */
  private heldUntil = 0;
  /**
   * Opens the list of what a key cell can be after the pointer is held 0.5 s on the M7887's names screen.
   *
   * Why: a tap on that screen steps the page (user, 2026-12-13), so assigning a key (user, 2026-12-12) is a hold, by
   * finger as by mouse (or a right click). The screen keeps touch-action: manipulation, so a finger can still scroll
   * the rack; the browser then sends pointercancel, which drops the hold.
   */
  private hold(e: PointerEvent): void {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-page]');
    if (!sc || e.button > 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    const stop = () => { clearTimeout(t); sc.removeEventListener('pointermove', move); };
    const move = (m: PointerEvent) => { if (Math.hypot(m.clientX - x0, m.clientY - y0) > 8) stop(); };
    const t = setTimeout(() => { stop(); this.heldUntil = performance.now() + 700; this.assign(e, true); }, 500);
    sc.addEventListener('pointermove', move);
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) sc.addEventListener(ev, stop, { once: true });
  }

  /**
   * Handles a click or right click on an INTERRUPT ORDER screen: it opens the list of what the input can be and sets
   * the pick. Gives true when it handled the event. Why: the IFB's order.
   */
  private order(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-order]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    if (dotMenuOpenFrom(sc)) { closeDotMenu(); return true; }
    if (!coms.online) return true;
    const [n, j] = sc.dataset.comsOrder!.split(':').map(Number);
    openDotMenu(sc, orderChoices(), orderOf(n)[j] ?? '', (v) => coms.set({ ifb: { n, slot: j + 1, input: v } }), undefined, `IFB ${n} interrupt ${j + 1}`);
    return true;
  }

  /**
   * Handles a click on a TEST VU's screen: it opens the list of what the VU can read. Gives true when it handled the
   * event. Why: the TEST VU picks.
   */
  private test(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-test]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    if (dotMenuOpenFrom(sc)) { closeDotMenu(); return true; }
    const i = +sc.dataset.comsTest!;
    openDotMenu(sc, testChoices(), testOn[i]!, (v) => { setTest(i, v); this.render(); }, undefined, `VU ${i + 1} reads`);
    return true;
  }

  /**
   * Moves the vanes of the TEST VUs each frame (their own ballistics; at rest without the Tap). Why: the frame loop.
   */
  private vanes(): void {
    this.el.querySelectorAll<HTMLElement>('[data-ir-vu^="test"]').forEach((v) => {
      const i = +v.dataset.irVu!.slice(4), db = coms.online ? testDbfs(testOn[i]!) + 18 : -30;
      const n = v.querySelector('.ir-vu-needle');
      if (n) moveVane(n, db);
    });
  }

  /** The zone names of the last draw (zonesNow). Why: the view draws again when they change. */
  private zonesDrawn: string | null = null;
  /**
   * Draws the modules again from the state, unless a label is being written or a knob is in the hand. Why: on each
   * change of shape.
   */
  private render(): void {
    if (tapeBusy(this.el)) return;
    if (this.dragging) return; // the knob in the hand keeps its element
    if (this.el.querySelector('.mtape-in') === document.activeElement && document.activeElement) return; // a label being written
    this.zonesDrawn = zonesNow();
    // a turret's name or tape changed: its chain shows the new ~name (fed())
    const fedNow = LINES.map((n) => `${fed(n, 2)}|${fed(n, 3)}`).join('\n');
    if (fedNow !== this.fedDrawn) { this.fedDrawn = fedNow; this.chainRacks.forEach((r) => r.redraw()); }
    // the turrets' tapes into the SDP of their streams, when they change (and again when the Tap comes back)
    if (coms.online) { const st = JSON.stringify(turretSdpTapes()); if (st !== this.sdpTapes) { this.sdpTapes = st; coms.tapes(JSON.parse(st)); } } else this.sdpTapes = '';
    const s = coms.s;
    const talkSide = onPanel(keyify(panelHtml({ id: 'M451' }, M451_PANEL, {
      op_talk: s.op_talk, prod_talk: s.prod_talk, slate: s.slate, threshold_db: s.threshold_db, level_db: s.level_db,
      ...Object.fromEntries(BUSES.map((b) => [`to_${b}`, coms.xp('TALK', b).on])),
      to_ALL: BUSES.every((b) => coms.xp('TALK', b).on),
    })), M451_EXTRA);
    // a line's face: the M7887 in the rack (LINE n; its own model no., not the console's M494: user, 2026-12-10:
    // "those rack mounted ones need a unique name"), or the M7880 (five wide, everything twice the size; PNL n, its own
    // endpoint) alone or in PANELS. Both keep the module id M494.<n> (its address, …/M494.<n>, its POP OUT, its tab);
    // the M7880's keys are M7880.<n> (they work PNL n's crosspoints)
    const lineFace = (n: number, wide: boolean) => {
      const k: Kind = wide ? 'PNL' : 'LINE', d = `${k}${n}`;
      faceW = wide ? WW : W;
      const vals: Record<string, number | boolean> = {
        talk: coms.xp('TALK', d).on, cue: coms.xp('PROGRAM', d).on, party: coms.xp(d, 'PARTY').on,
        talk_db: coms.xp('TALK', d).db, cue_db: coms.xp('PROGRAM', d).db,
        ...Object.fromEntries(LINES.filter((m) => m !== n).flatMap((m) => [[`to_${k}${m}`, coms.xp(d, `${k}${m}`).on], [`from_${k}${m}`, coms.xp(`${k}${m}`, d).on]])),
        talk_all: others(k, n).every((m) => coms.xp(d, m).on), listen_all: others(k, n).every((m) => coms.xp(m, d).on),
        // the keys assigned to other targets (web/keys.ts): their lamps
        ...Object.fromEntries(keyTargets(d).filter((t) => t !== 'ALL').flatMap((t) => [[`to_${t}`, coms.xp(d, t).on], [`from_${t}`, coms.xp(t, d).on]])),
      };
      // the M7880 has no RECEIVERS drawer: the inputs are picked at the CUE screen and the RX lamp
      const out = this.slot(wide ? '' : this.pick(`line${n}` as RxSlot, `LINE ${n} RX`) + `<div class="ir-tx" title="transmits ${esc(s.flows[d] ?? '')}">${esc(s.flows[d] ?? '')}</div>`,
        `M494.${n}`, wide ? 'M7880' : 'M7887', wide ? `Panel ${n}` : `Coms Line ${n}`,
        onPanel(keyify(panelHtml({ id: `${wide ? 'M7880' : 'M494'}.${n}` }, (wide ? m494Wide(n) : m494Panel(n)), {
          ...vals, ...(wide ? {} : pageLamps(n, vals)),
        }), (key) => key.startsWith('from_') || key === 'talk' || key === 'listen_all'), wide ? m494WideExtra(n) : m494Extra(n)), wide ? WIDE : 1);
      faceW = W;
      return wide ? out.replace('class="wbs-mod ir-mod coms-mod"', 'class="wbs-mod ir-mod coms-mod coms-wide"') : out;
    };
    const lines = LINES.map((n) => lineFace(n, PANEL === `M494.${n}`));
    // the M7888 SUPER PANEL (user, 2026-12-13): eight key modules and the global one of the user's line; the
    // M7887s on a tab of their own, MODULAR PANEL
    // each super panel (two, user 2026-12-13): eight key modules and the global one of its user's line
    const superOf = (p: number) => {
      const sl = superLine(p), sd = `LINE${sl}`;
      const svals: Record<string, number | boolean> = {
        talk: coms.xp('TALK', sd).on, cue: coms.xp('PROGRAM', sd).on, party: coms.xp(sd, 'PARTY').on, ndi: onNdi(sl),
        talk_db: coms.xp('TALK', sd).db, cue_db: coms.xp('PROGRAM', sd).db,
        ...Object.fromEntries(LINES.filter((m) => m !== sl).flatMap((m) => [[`to_LINE${m}`, coms.xp(sd, `LINE${m}`).on], [`from_LINE${m}`, coms.xp(`LINE${m}`, sd).on]])),
        talk_all: others('LINE', sl).every((m) => coms.xp(sd, m).on), listen_all: others('LINE', sl).every((m) => coms.xp(m, sd).on),
        ...Object.fromEntries(keyTargets(sd).filter((t) => t !== 'ALL').flatMap((t) => [[`to_${t}`, coms.xp(sd, t).on], [`from_${t}`, coms.xp(t, sd).on]])),
      };
      const keys = [...Array(SP_MODS).keys()].map((m) => this.slot('', `M7888.${sl}.${m + 1}`, 'M7888', `Super${p ? ' 2 ·' : ''} ${m + 1}`,
        onPanel(keyify(panelHtml({ id: `M7888.${sl}.${m + 1}` }, m7888Keys(sl, m, p), { ...svals, ...spLamps(sl, m, svals, p) }),
          (key) => key.startsWith('from_') || key === 'talk' || key === 'listen_all'), m7888KeysExtra(sl, m, p))));
      // the M451 at the left of its keys, with the user's line on its face (user, 2026-12-16), and the log at the right
      const m451 = this.slot(this.pick(`line${sl}` as RxSlot, `LINE ${sl} RX`) + `<div class="ir-tx" title="transmits ${esc(s.flows[sd] ?? '')}">${esc(s.flows[sd] ?? '')}</div>` + this.pick('op', 'OPERATOR MIC') + this.pick('prod', 'PRODUCER MIC'),
        p ? `M451.${p + 1}` : 'M451', 'M451', `Talkback · Line ${sl}`,
        joinPanels(talkSide, onPanel(keyify(panelHtml({ id: `M7888.${sl}` }, m451Line(sl), svals)), m451LineExtra(sl, p)), `M7888.${sl}`));
      const log = this.slot('', p ? `ADR40.${p + 1}` : 'ADR40', 'M5040R', 'Intercom ANC Receiver', onPanel(panelHtml({ id: 'ADR40' }, ANC_LOG_PANEL, {}), ancLogExtra()));
      return [m451, ...keys, log];
    };
    const sps = PANEL ? [] : [...Array(SP_PANELS).keys()].map(superOf);
    const supers = sps[0] ?? [];
    // the second super panel: a rack page of its own after the first
    const super2 = (sps[1] ?? []).map((h, i) => (i ? h : h.replace('data-rack-units="1"', 'data-rack-units="1" data-rack-break="page"')));
    const modular = supers.length ? lines.map((h, i) => (i ? h : h.replace('data-rack-units="1"', 'data-rack-units="1" data-rack-break="page"'))) : lines;
    // PANELS (user, 2026-12-08: "each of these panels should be on the rack to start", "then a pop out button on the
    // panel"): every M7880 racked, on tabs of their own (the footer's PANELS lists them), each with its POP OUT key
    const panels = PANEL ? [] : LINES.map((n) => {
      const out = lineFace(n, true).replace(/<\/section><\/div>$/, `<button type="button" class="coms-popout coms-popout-face" data-coms-popout="M494.${n}" title="${esc(`M7880 · PANEL ${n} alone in its own window, at its own address (…/M494.${n})`)}">POP OUT</button></section></div>`);
      return n === 1 ? out.replace('data-rack-units="5"', 'data-rack-units="5" data-rack-break="page"') : out;
    });
    const ifbs = IFBS.map((n) => {
      const f = s.ifb[n - 1];
      return this.slot(this.pick(`ifb${n}` as RxSlot, `IFB ${n} PROGRAM`) + this.pick(`ret${n}` as RxSlot, `IFB ${n} RETURN`) + `<div class="ir-tx" title="transmits ${esc(f?.flow ?? '')}">${esc(f?.flow ?? '')}</div>`,
        `IFB${n}`, 'M7889', `Headphone IFB ${n}`,
        onPanel(panelHtml({ id: `IFB${n}` }, IFB_PANEL, { depth_db: f?.depth_db ?? -24 }), ifbOrder(n)), 1, `IFB ${n} Headphone Interrupt`);
    });
    // the router's own crosspoints (WebRouter .wr-matrix-btn: the same button, lamp and colours in every theme;
    // user, 2026-12-04: "a matrix that matches and includes the router"), the send level under a made one.
    // Every panel its own row and column (user, 2026-12-09: "the intercom matrix should be much larger"): 32 × 41, two
    // modules five wide (a whole rack), the rows split over them, each with every column, the columns grouped
    const groups = DEST_GROUPS.map(([g, ds]) => `<th scope="colgroup" colspan="${ds.length}" aria-label="${g}" class="coms-grp" title="${esc(g)}">${ds.length > 1 ? g : ''}</th>`).join('');
    const head = DESTS.map((d) => `<th scope="col" data-dst-head="${d}"${GROUP_START.has(d) ? ' class="coms-g0"' : ''} title="${esc(nice(d) + whatIs(d))}"><span>${esc(nice(d))}</span><i class="coms-bar" data-dst-bar="${d}"></i></th>`).join('');
    const row = (src: string) => `<tr class="${src in ROUTER_NAME ? 'coms-router' : ''}"><th scope="row" data-src-head="${src}" title="${esc(src in ROUTER_NAME ? `the router's ${routerNo(src)} (${s.router?.[src] ?? ''})` : nice(src) + whatIs(src))}"><span>${src in ROUTER_NAME ? `<b>${routerNo(src)}</b> ${ROUTER_NAME[src]}` : esc(nice(src))}</span><i class="coms-bar" data-src-bar="${src}"></i></th>${DESTS.map((dst) => {
      const g0 = GROUP_START.has(dst) ? ' coms-g0' : '';
      if (src === dst) return `<td class="wr-td-crosspoint coms-xp-none${g0}"></td>`;
      const x = coms.xp(src, dst);
      const name = (v: string) => ROUTER_NAME[v] ?? nice(v);
      return `<td class="wr-td-crosspoint${g0}"><button type="button" class="wr-matrix-btn coms-xp${x.on ? ' connected' : ''}" data-xp data-src="${src}" data-dst="${dst}" aria-pressed="${x.on}" aria-label="${esc(`${name(src)} to ${nice(dst)}`)}" title="${esc(`${name(src)} → ${nice(dst)}${whatIs(dst)} · ${dB(x.db)} dB`)}" data-db="${x.on && x.db ? dB(x.db) : ''}"><span class="wr-matrix-led"></span></button></td>`;
    }).join('')}</tr>`;
    const sect = (t: string) => `<tr class="coms-sect"><th colspan="${DESTS.length + 1}">${t}</th></tr>`;
    const rowsOf = (part: (typeof SRC_GROUPS)[number][]) => part.map(([t, ss]) => (t ? sect(t) : '') + ss.map(row).join('')).join('');
    const table = (part: (typeof SRC_GROUPS)[number][], what: string) =>
      `<table class="coms-matrix" aria-label="${esc(`INTERCOM crosspoints, ${what}: sources down, destinations across`)}"><thead><tr class="coms-grps"><th></th>${groups}</tr><tr><th></th>${head}</tr></thead><tbody>${rowsOf(part)}</tbody></table>`;
    const matrix = this.slot(this.pick('program', 'PROGRAM (CUE)') + `<div class="ir-tx${s.error ? ' ir-tx-err' : ''}" title="${esc(s.error)}">${esc(s.error)}</div>`,
      'MATRIX', 'M712M', 'Talk Matrix · Lines · Panels', table(SRC_GROUPS.slice(0, 3), 'the M451, the program, the lines and the panels'), 5, 'MATRIX Talk Crosspoints · Lines · Panels');
    // the second half: the turrets and the router; the way back to the panels on it (user, 2026-12-06: "panels button
    // should be on this panel on the right")
    const matrix2 = this.slot('', 'MATRIX2', 'M712M', 'Talk Matrix · Turrets · Router',
      table(SRC_GROUPS.slice(3), 'the turrets and the router')
      + '<button type="button" class="wbs-key coms-jump-key coms-jump-mini" data-coms-jump="1" title="Back to the Panels">← PANELS</button>', 5, 'MATRIX Talk Crosspoints · Turrets · Router');
    // the IFBs: into the Monitoring rack's bay as they are (their element is display: contents)
    // the last panel of the lines jumps to the MATRIX on the next tab, and the MATRIX has one back (user, 2026-12-05:
    // "the last panel on the intercom should be a jump to the matrix and the matrix needs a jump back to the panels")
    const jump = (to: number, model: string, does: string, key: string) => `<div class="ir-slot coms-slot coms-jump" data-rack-units="1">
      <section class="wbs-mod ir-mod coms-mod" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-panel-grp"><button type="button" class="wbs-key coms-jump-key" data-coms-jump="${to}" title="${esc(does)}">${key}</button></div>
      </section></div>`;
    const tests = [0, 1].map((m) => this.slot('', `TVU${m + 1}`, 'M405F', 'Test Meters', onPanel(panelHtml({ id: `TVU${m + 1}` }, testPanel(m), {}), testExtra(m)), 1, 'VU Test Meters'));
    // MICROCOM III: the assignment software's screen, four modules wide (an 80 × 25 screen is 1.6 : 1)
    // (a fifth module where its row has one free: the screen as big as the 3U height allows, rack-ratio.ts)
    const mc3 = `<div class="ir-slot coms-slot coms-mc3" data-rack-units="4" data-rack-grow="5">
      <section class="wbs-mod ir-mod coms-mod" data-coms="MC3" aria-label="MICROCOM III Assignment Software" title="MicroCOM III: the intercom matrix's assignment software (click the screen to type; Alt+1 … Alt+0 = F1 … F10)">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M7003</span></div>
        <div class="wbs-mod-does">MICROCOM III</div>
        <div class="wbs-mod-grp mc3-mcr" data-title="MASTER CONTROL">${venuePickerHtml()}</div>
        <div class="wbs-mod-grp ir-panel-grp mc3-face"><div class="mc3-crt"><div class="mc3-glass" data-mc3></div></div></div>
      </section></div>`;
    const stations = LINES.map((n) => {
      // its chain's deep settings in its place: the turret as it was (hidden, hideTurrets), not swapped for a new one
      if (this.deepChain.has(n) && this.stnParts[n - 1]) return this.stnParts[n - 1]!;
      const t = s.stn[n - 1]!;
      faceW = SW;
      const out = this.slot(PANEL ? '' : this.pick(`stn${n}` as RxSlot, `ANNOUNCER ${n} MIC`) + `<div class="ir-tx" title="hears ${esc(t.flow)}">${esc(t.flow)}</div>`,
        `M7886.${n}`, 'M7886', `Announcer ${n}`,
        onPanel(keyify(panelHtml({ id: `M7886.${n}` }, STN_PANEL, {
          mic_on: t.mic, mic_off: !t.mic, talkback: t.talkback, spk_db: t.spk_db, hs_l_db: t.hs_l_db, hs_r_db: t.hs_r_db, dim_db: t.dim_db ?? -20,
        })), stnExtra(n)), 4);
      faceW = W;
      // the TALLY beside it (M755): its big lamp and FLICK
      const tally = PANEL ? '' : this.slot('', `M755.${n}`, 'M755', `Tally ${n}`, onPanel(keyify(panelHtml({ id: `M755.${n}` }, TALLY_PANEL, { flick: false })), tallyExtra(n)));
      // the stations start a tab of their own, each a rack of its own: the turret, its TALLY, then its mic's chain
      return (this.stnParts[n - 1] = out.replace('data-rack-units="4"', `data-rack-units="4" data-rack-break="${n === 1 ? 'page' : 'rack'}"`)
        .replace('class="wbs-mod ir-mod coms-mod"', 'class="wbs-mod ir-mod coms-mod coms-stn"') + tally);
    });
    // each turret then its chain (its own element, put in after the mount)
    const turrets = stations.flatMap((h, i) => (this.chains[i] ? [h, `<div class="coms-chain" data-coms-chain="${i + 1}"></div>`, c303Html(`stn${i + 1}`, names[`STN${i + 1}`] ?? '')] : [h]));
    // the captioners of the panels and of the lines: a tab, a bucket each
    const captions = (['PNL', 'LINE'] as const).flatMap((k) => LINES.map((n) => c303Html(`${k.toLowerCase()}${n}`, names[`${k}${n}`] ?? '', n === 1 ? (k === 'PNL' ? 'page' : 'rack') : '')));
    // a lone panel at its own address: only that module
    if (PANEL && this.opts.part !== 'ifb') {
      this.mount([...lines.filter((_, i) => `M494.${LINES[i]}` === PANEL), ...stations.filter((_, i) => `M7886.${LINES[i]}` === PANEL)]);
      return;
    }
    this.mount(this.opts.part === 'ifb' ? ifbs : [
      // the M451, its eight key modules and the M5040R (the way to the MATRIX is on it); a panel alone: the M451 and the way
      ...(supers.length ? supers : [this.slot(this.pick('op', 'OPERATOR MIC') + this.pick('prod', 'PRODUCER MIC'), 'M451', 'M451', 'Talkback', talkSide), jump(2, 'MATRIX', 'To the Talk Crosspoints', 'MATRIX<br>→')]),
      // the MATRIX a rack of its own (two halves, five wide each), its way back on its right half
      ...super2, matrix, matrix2, ...tests, mc3, ...turrets, ...panels, ...modular, ...captions]);
    // the chains' own elements in their places (a new bay came with empty stand-ins)
    // patchRack keeps a chain in its place: it is marked as drawn from the stand-in's HTML (rack-patch.ts markDrawn).
    this.el.querySelectorAll<HTMLElement>('.coms-chain').forEach((ph) => {
      const c = this.chains[+ph.dataset.comsChain! - 1];
      if (c && ph !== c) { markDrawn(c, ph.outerHTML); ph.replaceWith(c); }
    });
    this.hideTurrets();
    const glass = this.el.querySelector<HTMLElement>('[data-mc3]');
    if (glass) mountMc3(glass);
    const venue = this.el.querySelector<HTMLSelectElement>('[data-mc3-venue]');
    if (venue && !venue.dataset.wired) {
      venue.dataset.wired = '1';
      venue.addEventListener('change', () => { void setMcrVenue(Number(venue.value)).then((said) => console.info(`[microcom] ${said}`)); });
    }
  }

  /**
   * Hides each turret whose chain shows the deep settings of a module (they stand in the first place of its rack).
   * The element stays with its tab (data-rack-page), so TURRETS still names that tab. Why: the deep settings need
   * the space.
   */
  private hideTurrets(): void {
    LINES.forEach((n) => [`M7886.${n}`, `M755.${n}`].forEach((m) => this.el.querySelector(`[data-coms="${m}"]`)?.closest('.ir-slot')?.classList.toggle('coms-deep-hide', this.deepChain.has(n))));
  }

  /** The HTML of the rack at the last mount. Why: mount() does nothing when it is the same. */
  private built = '';
  /**
   * Puts the modules up with patchRack (src/modules/rack-patch.ts): a module whose values changed is updated in
   * place, a changed module is swapped, the others stay.
   *
   * Why: the user asked for it (user, 2026-12-05: "every time I click a button on the intercom the intercom matrix
   * pops in and redraws itself"). A whole new bay came in without the rack's .rack-spill (the MATRIX on the next
   * tab) and showed until the rack fitted again. #43: one lamp or label changed, and before, its whole module was
   * built again.
   */
  private mount(parts: string[]): void {
    const ifb = this.opts.part === 'ifb';
    const html = ifb ? parts.join('') : `<div class="wbs-bay ir-bay coms-bay">${parts.join('')}</div>`;
    // The same rack as the last time (most polls): parse nothing.
    if (html === this.built && (ifb ? this.el.firstElementChild : this.el.querySelector(':scope > .coms-bay'))) return;
    this.built = html;
    if (!patchRack(this.el, html)) return;
    this.els = null; // paint() finds its lamps and bars again.
    ancPanels.paint(this.el); // a face drawn new has a dark message screen
    ancLog.paint(this.el);
    paintCaptions(this.el);
    this.drawn = null; // Paint the lamps again.
  }

  /** Handles a click on a key, a crosspoint, a screw or a jump. Why: the keys and the matrix. */
  private click(e: Event): void {
    if (rxScrewClick(e)) return;
    // the super panel's LINE screen: the next line is the user's
    const sup = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-super]');
    if (sup) { stepSuperLine(+(sup.dataset.comsSuper || 0)); this.render(); return; }
    const j = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-jump]');
    if (j) {
      // the INTERCOM's tab by the address (lower-unit-switcher.ts: #coms, #coms-2; the skin after the /)
      const skin = location.hash.slice(1).split('/')[1];
      const page = +j.dataset.comsJump!;
      // the rack it is in turns its tab, top or bottom (user, 2026-12-06: "in APK mode, matrix and panels toggles
      // should
      // work on the top rack or bottom rack"): the switcher takes it when the view is on a rack of its own
      const ev = new CustomEvent('xtm-view-page', { cancelable: true, detail: { view: 'coms', page: page - 1 } });
      if (!window.dispatchEvent(ev)) return;
      location.hash = `coms${page > 1 ? `-${page}` : ''}${skin ? `/${skin}` : ''}`;
      return;
    }
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    if (x) { coms.set({ xp: { src: x.dataset.src!, dst: x.dataset.dst!, on: !coms.xp(x.dataset.src!, x.dataset.dst!).on } }); this.render(); return; }
    const t = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-mod]');
    if (!t) return;
    const mod = t.dataset.irMod!, key = t.dataset.irKey!, s = coms.s;
    if (mod === 'M451') {
      if (key === 'op_talk' || key === 'prod_talk' || key === 'slate') coms.set({ [key]: !s[key] });
      else if (key === 'to_ALL') coms.set({ all: !BUSES.every((b) => coms.xp('TALK', b).on) });
      else if (key.startsWith('to_')) { const dst = key.slice(3); coms.set({ xp: { src: 'TALK', dst, on: !coms.xp('TALK', dst).on } }); }
    } else if (mod.startsWith('M7886.')) {
      const n = +mod.slice(6);
      if (key === 'mic_on' || key === 'mic_off') coms.set({ stn: { n, mic: key === 'mic_on' } });
      // TALKBACK is momentary: a pointer holds it (drag()), the keyboard while Space / Enter is down (the keydown
      // below)
    } else if (mod.startsWith('M755.')) {
      // FLICK from the keyboard (a pointer flicks on pointerdown, drag())
      if (key === 'flick' && (e as MouseEvent).detail === 0) { const n = +mod.slice(5); coms.set({ stn: { n, flick: true } }); coms.set({ stn: { n, flick: false } }); }
      if (key === 'flick' && (e as MouseEvent).detail === 0 && coms.s.stn[+mod.slice(5) - 1]?.flick === undefined) flick(t.closest('.coms-mod')?.querySelector<HTMLElement>('.coms-tally') ?? null);
      return;
    } else if (/^(M494|M7880|M7888)\./.test(mod)) {
      // the M494's (M7887) and M7888's keys on LINE n, the M7880's on PNL n
      const k: Kind = mod.startsWith('M7880.') ? 'PNL' : 'LINE', d = `${k}${mod.split('.')[1]}`;
      // BACK / NEXT: the page of keys (no TAP needed); the M7888's two groups
      if ((key === 'page_back' || key === 'page_next') && /^M7888\.\d+\.\d+$/.test(mod)) { const [, l, mm] = mod.split('.'), m = +mm! - 1, p = spOfLine(+l!); setKeyPage(`${spPre(p)}${m + 1}`, (spGroup(m, p) + 1) % SP_GROUPS); }
      else if (key.startsWith('none_')) { /* an empty cell: its keys do nothing until assigned */ }
      else if (key === 'page_back' || key === 'page_next') setKeyPage(d, pageStep(keyPage(d), key === 'page_next' ? 1 : -1));
      else if (key === 'talk') coms.set({ xp: { src: 'TALK', dst: d, on: !coms.xp('TALK', d).on } });
      else if (key === 'cue') coms.set({ xp: { src: 'PROGRAM', dst: d, on: !coms.xp('PROGRAM', d).on } });
      // NDI: the NDI LINE preset on or off; the Tap sets both sides (NDI TX n and the line's receiver NDI RX n)
      else if (key === 'ndi') { const n = +mod.split('.')[1]!; coms.set({ ndi_line: { n, on: !onNdi(n) } }); }
      else if (key === 'party') coms.set({ xp: { src: d, dst: 'PARTY', on: !coms.xp(d, 'PARTY').on } });
      else if (key === 'talk_all' || key === 'listen_all') {
        // every other line, one crosspoint each: all on unless all are on already
        const n = +d.slice(k.length), pair = (m: string): [string, string] => (key === 'talk_all' ? [d, m] : [m, d]);
        const on = !others(k, n).every((m) => coms.xp(...pair(m)).on);
        for (const m of others(k, n)) { const [src, dst] = pair(m); coms.set({ xp: { src, dst, on } }); }
      }
      else if (key.startsWith('to_')) { const m = key.slice(3); coms.set({ xp: { src: d, dst: m, on: !coms.xp(d, m).on } }); }
      else if (key.startsWith('from_')) { const m = key.slice(5); coms.set({ xp: { src: m, dst: d, on: !coms.xp(m, d).on } }); }
    }
    this.render();
  }

  /** Changes the level of a crosspoint by `d` dB (and sets it on). Why: the wheel on the matrix. */
  private nudge(x: HTMLElement, d: number): void {
    const cur = coms.xp(x.dataset.src!, x.dataset.dst!);
    const db = Math.max(-60, Math.min(10, Math.round((cur.db + d) * 2) / 2));
    coms.set({ xp: { src: x.dataset.src!, dst: x.dataset.dst!, db, on: true } });
    x.dataset.db = db ? dB(db) : '';
    x.classList.add('connected');
  }

  /** Turns a knob to position t (0 … 1) and sends the value in 0.5 dB steps. Why: drag and wheel on a knob. */
  private turn(knob: HTMLElement, t: number): void {
    const k = knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    const v = Math.round(fromT(k.k, Math.max(0, Math.min(1, t))) * 2) / 2;
    if (v === k.get()) return;
    k.set(v);
    knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(k.k, v)).toFixed(1)})`));
    knob.title = `${k.k.label} ${dB(v)} dB`;
  }

  /**
   * Handles a pointer down: FLICK, TALKBACK and other held keys, and the drag of a knob or of a crosspoint's level.
   * Why: the keys that are held and the knobs.
   */
  private drag(e: PointerEvent): void {
    // a TALLY's FLICK: the lamp blinks while held, on each console (without a TAP, or with an older one, only here)
    const fk = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-key="flick"][data-ir-mod^="M755."]');
    if (fk) {
      fk.classList.add('active');
      fk.setPointerCapture(e.pointerId);
      if (coms.online && coms.s.stn[+fk.dataset.irMod!.slice(5) - 1]?.flick !== undefined) {
        const n = +fk.dataset.irMod!.slice(5);
        coms.set({ stn: { n, flick: true } });
        const up = () => { fk.classList.remove('active'); coms.set({ stn: { n, flick: false } }); };
        fk.addEventListener('pointerup', up, { once: true });
        fk.addEventListener('pointercancel', up, { once: true });
        return;
      }
      flick(fk.closest('.coms-mod')?.querySelector<HTMLElement>('.coms-tally') ?? null, new Promise((done) => {
        const up = () => { fk.classList.remove('active'); done(); };
        fk.addEventListener('pointerup', up, { once: true });
        fk.addEventListener('pointercancel', up, { once: true });
      }));
      return;
    }
    if (!coms.online) return;
    // a station's TALKBACK is momentary (user, 2026-12-12: "talkback is not latching, momentary"; it latched from
    // 2026-12-10): open while held, shut when let go
    const tb = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-key="talkback"][data-ir-mod^="M7886."]');
    if (tb) {
      const n = +tb.dataset.irMod!.slice(6);
      tb.setPointerCapture(e.pointerId);
      coms.set({ stn: { n, talkback: true } });
      tb.classList.add('active');
      const up = () => { coms.set({ stn: { n, talkback: false } }); tb.classList.remove('active'); };
      tb.addEventListener('pointerup', up, { once: true });
      tb.addEventListener('pointercancel', up, { once: true });
      return;
    }
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    const k = !x && knob ? knobOf(knob.dataset.irMod!, knob.dataset.irKey!) : null;
    if (knob && k) {
      // The drag law (src/modules/knob-drag.ts): up / down, 200 px for the sweep; a tap changes nothing.
      knobDragT(e, knob, k.k, toT(k.k, k.get()), (t) => { this.dragging = true; this.turn(knob, t); }, (moved) => { this.dragging = false; if (moved) this.render(); });
      return;
    }
    const el = x;
    if (!el) return;
    const y0 = e.clientY;
    let moved = false;
    const start = coms.xp(x!.dataset.src!, x!.dataset.dst!).db;
    let last = start;
    const move = (m: PointerEvent) => {
      if (!moved && Math.abs(y0 - m.clientY) < 3) return;
      if (!moved) { moved = true; this.dragging = true; el.setPointerCapture(e.pointerId); }
      const db = start + (y0 - m.clientY) / 4; if (Math.abs(db - last) >= 0.5) { this.nudge(x!, db - coms.xp(x!.dataset.src!, x!.dataset.dst!).db); last = db; }
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      if (moved) {
        // a drag is not a click: swallow the click that follows it
        el.addEventListener('click', (c) => c.stopPropagation(), { once: true, capture: true });
        this.dragging = false;
        this.render();
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
    el.addEventListener('pointercancel', up, { once: true });
  }

  /** Handles the wheel on a knob or a crosspoint. Why: a fine change of level. */
  private wheel(e: WheelEvent): void {
    if (!coms.online) return;
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!x && !knob) return;
    e.preventDefault();
    if (x) { this.nudge(x, e.deltaY < 0 ? 1 : -1); return; }
    const k = knobOf(knob!.dataset.irMod!, knob!.dataset.irKey!);
    const d = k ? wheelT(e, k.k) : 0;
    if (k && d) this.turn(knob!, toT(k.k, k.get()) + d);
  }

  /** Paints the lamps and the bars each frame that the tab shows. Why: the meters and keys follow the Tap. */
  private paint(): void {
    const s = coms.s, on = coms.online;
    const hot = (db: number | undefined) => (db ?? -120) > -50;
    const lamps: Record<string, Record<string, boolean>> = {
      M451: { op: s.op_talk, prod: s.prod_talk, slate: s.slate, gr: s.gr_db > 0.5 },
      ...Object.fromEntries(IFBS.map((n) => [`IFB${n}`, { keyed: !!s.ifb[n - 1]?.keyed, ret: hot(s.ifb[n - 1]?.ret_dbfs) }])),
    };
    for (const n of LINES) {
      for (const [mod, d] of [[`M494.${n}`, `LINE${n}`], [`M7888.${n}`, `LINE${n}`], [`M7880.${n}`, `PNL${n}`]]) {
        lamps[mod!] = { talk: coms.xp('TALK', d!).on, cue: coms.xp('PROGRAM', d!).on, party: coms.xp(d!, 'PARTY').on, rx: hot(s.src_dbfs[d!]), tx: hot(s.dst_dbfs[d!]), ndi: onNdi(n) };
      }
      // a turret's RX: its mic heard (open and talking)
      lamps[`M7886.${n}`] = { rx: hot(s.src_dbfs[`STN${n}`]) };
      // its TALLY: red while the mic is on or its voice is on program over NDI (stn.program, NDI.WBSps.ca#4), yellow
      // while TALKBACK is held
      lamps[`M755.${n}`] = { mic: !!s.stn[n - 1]?.mic || !!s.stn[n - 1]?.program, tb: !!s.stn[n - 1]?.talkback };
    }
    for (const n of IFBS) for (let j = 0; j < IFB_ORDER; j++) lamps[`IFB${n}`][`open${j}`] = !!s.ifb[n - 1]?.open?.[j];
    const els = this.paintEls();
    // a lamp is written only when it turns on or off (most sit still from poll to poll)
    for (const { e, mod, key } of els.lamps) {
      const lit = on && !!lamps[mod]?.[key];
      if (e.classList.contains('lit') !== lit) e.classList.toggle('lit', lit);
    }
    // FLICK: the Tap says which lamps blink. The blink keeps to the wall clock, so each window blinks at the same time.
    for (const { e, n } of els.tallies) {
      const f = s.stn[n - 1]?.flick;
      if (f === undefined || !on || e.classList.contains('coms-flick') === f) continue;
      if (f) e.style.animationDelay = `${-(Date.now() % 300)}ms`;
      e.classList.toggle('coms-flick', f);
    }
    const bar = (e: HTMLElement, db: number | undefined) => putVar(e, '--h', `${Math.max(0, Math.min(100, (((db ?? -120) + 60) / 60) * 100)).toFixed(0)}%`);
    for (const { e, key } of els.src) bar(e, s.src_dbfs[key]);
    for (const { e, key } of els.dst) bar(e, s.dst_dbfs[key]);
  }

  /**
   * The lamps and bars that paint() writes, found once for each mount (not ten times a second), and cleared when a
   * module is swapped. Why: speed.
   */
  private els: { tallies: { e: HTMLElement; n: number }[]; lamps: { e: HTMLElement; mod: string; key: string }[]; src: { e: HTMLElement; key: string }[]; dst: { e: HTMLElement; key: string }[] } | null = null;
  /** Finds the lamps and bars that paint() writes. Why: `els`. */
  private paintEls(): NonNullable<ComsView['els']> {
    if (this.els && this.els.lamps.every((l) => l.e.isConnected)) return this.els;
    const lamps: { e: HTMLElement; mod: string; key: string }[] = [];
    // an M7880 (module id M494.<n>, wide) lights by PNL n: its lamps under M7880.<n>
    this.el.querySelectorAll<HTMLElement>('[data-coms]').forEach((m) => {
      const mod = m.classList.contains('coms-wide') ? m.dataset.coms!.replace(/^M494\./, 'M7880.') : m.dataset.coms!;
      m.querySelectorAll<HTMLElement>('[data-ir-lamp]').forEach((e) => lamps.push({ e, mod: e.closest<HTMLElement>('[data-coms-lamps]')?.dataset.comsLamps ?? mod, key: e.dataset.irLamp! }));
    });
    const bars = (sel: string, k: 'srcBar' | 'dstBar') => Array.from(this.el.querySelectorAll<HTMLElement>(sel), (e) => ({ e, key: e.dataset[k]! }));
    const tallies = Array.from(this.el.querySelectorAll<HTMLElement>('[data-coms^="M755."] .coms-tally'), (e) => ({ e, n: +e.closest<HTMLElement>('[data-coms]')!.dataset.coms!.slice(5) }));
    return (this.els = { tallies, lamps, src: bars('[data-src-bar]', 'srcBar'), dst: bars('[data-dst-bar]', 'dstBar') });
  }

  /**
   * Gives what a COMS control is on the Audio Tap, for the card that a resting pointer opens (src/app/api-hover.ts).
   * Why: each control shows its API.
   */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el) || onChain(el)) return null;
    const h = el as HTMLElement;
    const cc = captionsApiOf(h);
    if (cc) return cc;
    const mod = h.closest<HTMLElement>('[data-coms]') ?? h.closest('.ir-slot')?.querySelector<HTMLElement>('[data-coms]');
    const module = mod?.getAttribute('aria-label') ?? 'INTERCOM';
    const does = 'Ward-Beck INTERCOM: talk buses TB 1–4, lines (M7887) 1–8, panels (M7880) 1–8, turrets (M7886) 1–8, the party bus, eight IFBs and AUX 1–4, every one an MXL flow (wbs-coms-…)';
    const read = (f: string) => `/api/coms → ${f}`;
    const post = (control: string, value: string, range: string, body: Record<string, unknown>, r: string): ApiTarget =>
      ({ module, does, control, value, range, method: 'POST', path: '/api/coms', body, read: read(r) });
    if (h.matches('[data-xp]')) {
      const x = coms.xp(h.dataset.src!, h.dataset.dst!);
      return post(`${nice(h.dataset.src!)} → ${nice(h.dataset.dst!)}`, x.on ? `on, ${dB(x.db)} dB` : 'off', 'on: true | false · db: −60 … +10',
        { xp: { src: h.dataset.src, dst: h.dataset.dst, on: !x.on, db: x.db } }, `xp["${h.dataset.src}>${h.dataset.dst}"]`);
    }
    if (h.matches('select[data-coms-rx]')) {
      const k = h.dataset.comsRx!;
      return post(`${k} receiver`, coms.s.rx[k as RxSlot]?.label || 'nothing', 'any MXL flow: GET /api/racks/flows', { rx: { [k]: (h as HTMLSelectElement).value || '<flow id>' } }, `rx.${k}`);
    }
    const m = h.dataset.irMod, key = h.dataset.irKey;
    if (!m || !key) return null;
    const k = knobOf(m, key);
    if (k) {
      const body = m === 'M451' ? { [key]: k.get() } : m.startsWith('M7886.') ? { stn: { n: +m.slice(6), [key]: k.get() } } : m.startsWith('IFB') ? { ifb: { n: +m.slice(3), depth_db: k.get() } }
        : { xp: { src: key === 'talk_db' ? 'TALK' : 'PROGRAM', dst: `${m.startsWith('M7880.') ? 'PNL' : 'LINE'}${m.split('.')[1]}`, db: k.get() } };
      return post(k.k.label, `${dB(k.get())} dB`, `${k.k.min} … ${k.k.max} dB`, body, m === 'M451' ? key : m.startsWith('M7886.') ? `stn[${+m.slice(6) - 1}].${key}` : m.startsWith('IFB') ? `ifb[${+m.slice(3) - 1}].depth_db` : 'xp');
    }
    if (m === 'M451') {
      if (key === 'to_ALL') return post('ALL', String(BUSES.every((b) => coms.xp('TALK', b).on)), 'true | false: TALK to TB 1–4 and PARTY', { all: true }, 'xp["TALK>…"]');
      if (key.startsWith('to_')) { const d = key.slice(3); return post(`TALK to ${nice(d)}`, String(coms.xp('TALK', d).on), 'true | false', { xp: { src: 'TALK', dst: d, on: !coms.xp('TALK', d).on } }, `xp["TALK>${d}"]`); }
      const v = (coms.s as any)[key];
      return post(key.replace('_', ' ').toUpperCase(), String(v), 'true | false', { [key]: !v }, key);
    }
    if (m.startsWith('M7886.')) {
      const n = +m.slice(6), t = coms.s.stn[n - 1]!;
      if (key === 'talkback') return post('TALKBACK', String(t.talkback), 'momentary: true while held', { stn: { n, talkback: true } }, `stn[${n - 1}].talkback`);
      return post(key === 'mic_on' ? 'MIC ON' : 'MIC OFF', t.mic ? 'mic on' : 'mic off', 'mic: true | false', { stn: { n, mic: key === 'mic_on' } }, `stn[${n - 1}].mic`);
    }
    if (/^(M494|M7880)\./.test(m)) {
      const kd: Kind = m.startsWith('M7880.') ? 'PNL' : 'LINE', n = +m.split('.')[1]!, d = `${kd}${n}`;
      if (key === 'talk_all' || key === 'listen_all') {
        const t = key === 'talk_all', all = others(kd, n).every((x) => (t ? coms.xp(d, x) : coms.xp(x, d)).on);
        return post(t ? `TALK to every ${KIND_WORD[kd].toLowerCase()}` : `LISTEN to every ${KIND_WORD[kd].toLowerCase()}`, String(all), `true | false: one crosspoint per other ${KIND_WORD[kd].toLowerCase()}`, { xp: t ? { src: d, dst: `${kd}…`, on: !all } : { src: `${kd}…`, dst: d, on: !all } }, t ? `xp["${d}>${kd}…"]` : `xp["${kd}…>${d}"]`);
      }
      const [src, dst] = key === 'talk' ? ['TALK', d] : key === 'cue' ? ['PROGRAM', d] : key.startsWith('to_') ? [d, key.slice(3)] : key.startsWith('from_') ? [key.slice(5), d] : [d, 'PARTY'];
      return post(key.startsWith('to_') ? `TALK to ${nice(key.slice(3))}` : key.startsWith('from_') ? `LISTEN to ${nice(key.slice(5))}` : key.toUpperCase(), String(coms.xp(src, dst).on), 'true | false', { xp: { src, dst, on: !coms.xp(src, dst).on } }, `xp["${src}>${dst}"]`);
    }

    return null;
  }
}
