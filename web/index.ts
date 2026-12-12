/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The COMS rack (user, 2026-12-04: "a whole rack called COMS … the M451, the talkback, the headphone interrupt, the bus
 * slating, the coms line, the transmit, the receiver, the party bus … like talk busses … an operator mic … a push
 * button that routes to all of them … these crosspoints and send levels should be adjustable … 32ME, that ilk screen";
 * four talk buses and four coms lines; 2026-12-04: "make it 8 coms lines"). The COMS rack: the M451, eight M494s, the
 * MATRIX. The two IFBs are drawn in the Monitoring rack (user, 2026-12-04: "these belong in the monitoring section"):
 * the same view, `part: 'ifb'`, mounted there by the host.
 *
 *   M451 TALKBACK  (1977) OPERATOR and PRODUCER mics, each heard while its TALK key is in; THRESHOLD (the 5:1
 *                  compressor), LEVEL; SLATE (the 25 Hz slating oscillator); the routing keys TB 1 … 4, PARTY, ALL.
 *   M494 LINE ×8   a coms line: what comes back (its receiver), TALK (the M451 down the line), CUE (PROGRAM down the
 *                  line), PARTY (on the party bus, hearing it less its own voice), the TALK and CUE send levels.
 *   M7880 PNL ×8   the wide line panel (PANELS tabs; POP OUT at …/M494.<n>), keys as the M494's on its own PNL n.
 *
 * Every panel its own endpoint (user, 2026-12-09: "the intercom matrix should be much larger", "the announcer turrets
 * and the panels and the intercoms are all different panels", "8 announce turrets, then 8 panels then 8 module
 * panels"): LINE n (M494), PNL n (M7880) and STN n (M7886) each have their own receiver (line<n> / pnl<n> / stn<n>,
 * picked at its RX lamp), their own row and column on the MATRIX and their own transmit (wbs-coms-line<n> /
 * wbs-coms-pnl<n> / the turret's wbs-coms-stn<n>). A panel's keys work its own crosspoints: the M494's to the other
 * LINEs, the M7880's to the other PNLs (cross-kind on the MATRIX); the lines and panels each have their own CUE input.
 *   IFB ×2         (in the Monitoring rack) the headphone interrupt: a program receiver, the bus that interrupts it, how far it goes DOWN.
 *   M7886 ×8       ANNOUNCER TURRET (user, 2026-12-06: "These are Announcer Turrets", "new number"; "this should be a turret as well, I would like a rack of these in the intercoms",
 *                  "4 modules wide that can pop out") STN n: the speaker grille, MIC ON / OFF (its mic, receiver
 *                  stn<n>, latched), TALKBACK (momentary: open while held), SPEAKER LEVEL and HEADSET L / R (what it
 *                  hears, its own STN n mix, on wbs-coms-stn<n>). Its own tab; POP OUT under its bottom screw puts it
 *                  alone in a window at ward-beck.ca/M7886.<n>.
 *   CHAIN ×8       beside each turret its mic's processing (user, 2026-12-10: "Right beside each announcer turret I would like
 *                  an EQ and Compressor and GATE. So turret then channel of processing for the microphone", "each turret
 *                  needs this rack setup so now 8 racks"): M467.<40+n> gate → M462B.<40+n> EQ → M466.<40+n> compressor (its
 *                  M466M meter beside it; the gate first: user, 2026-12-10), the insert racks' own faces and DSP (src/modules/insert-rack.ts,
 *                  hosted in this bay: InsertHost). The TAP wires them (COMS rust wire_chains) and hears STN n's mic
 *                  through them; each module's IN key is its bypass. Turret n starts a rack of its own: 4 + 4 modules.
 *   M755 ×8        TALLY beside each turret (user, 2026-12-10: "the module beside the turret should be the TALLY module …
 *                  a BIG LIGHT that turns on when the mic turns on … a FLICK button square one that flicks the tally
 *                  light"; "green when the mic is on, the light is white when off … and yellow when talking back"; 2026-12-12: "MIC on
 *                  is RED... mic off is green"): the
 *                  archive's M755 1-Lamp Driver Module (1971), one big lamp, and FLICK (blinks it while held, three
 *                  blinks at least). Its lamps are IS-07 tallies like every other (NMOS-IS-07 tally.ts).
 *   MATRIX ×2      the 32ME's kind of screen, five modules wide each, a whole rack together: every source × destination
 *                  (32 × 41), the rows split over the two (TALK · PROGRAM · LINES · PANELS, then TURRETS · ROUTER), the
 *                  columns grouped (TALK BUSES · LINES · PANELS · TURRETS · PARTY · IFB · AUX); lit when on, its send
 *                  level in it (click: on / off; wheel or drag: level; double-click: 0 dB). PROGRAM's receiver under it.
 *
 * The TAP does the audio (apps/inserts coms.rs → /api/coms); the talk buses, line transmits, the party bus and the
 * IFBs are MXL flows (wbs-coms-tb1 …), there for the router and every receiver. Without the TAP the modules are
 * drawn in colour, nothing lit, and the receivers say 'no TAP'.
 */

import { swapPiece } from '../../src/app/rack-ratio';
import { InsertRack, installKnobDefs, panelHtml, toT, fromT, rxScrew, rxSlotOpen, rxScrewClick, moveVane, vuSize, type Panel, type PanelKnob, type PanelItem } from '../../src/modules/insert-rack';
import { racks } from '../../src/audio/engine/racks';
import { flowOptions } from '../../src/modules/flow-options';
import { WBS_LOGO_PATH } from '../../src/views/xtm/lib/wbs-logo';
import { shownFrames, putVar, isShown, onShown } from '../../src/modules/visible-loop';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { renderDotMatrix } from '../../src/views/xtm/lib/dot-matrix';
import { DM_YELLOW } from '../../src/views/xtm/lib/dot-name';
import { FONT_5X7 } from '../../src/views/xtm/lib/font-5x7';
import { coms, SOURCES, DESTS, LINES, IFBS, KINDS, type Kind, type RxSlot } from './coms';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu, type DotChoice } from '../../src/views/xtm/lib/dot-select';
import { openDotKeyboard, type DotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { editTape, maskingTape, tapeBusy, tapeStore } from '../../src/modules/masking-tape';
import { mountMc3, setMcrVenue, venuePickerHtml } from './mc3';
import { PANEL, popOutPanel, panelOut, onPanels, panelUrl } from '../../src/app/lower-unit-switcher';
import { M462B } from '../../Filters.WBSps.ca/web/M462B';
import { M466 } from '../../Compressor.WBSps.ca/web/M466';
import { m466m } from '../../Compressor.WBSps.ca/web/M466M';
import { M467 } from '../../Compressor.WBSps.ca/web/M467';
import type { InsertFace } from '../../src/modules/insert-rack';

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const BUSES = ['TB1', 'TB2', 'TB3', 'TB4', 'PARTY'];
/** The lines' names (user, 2026-12-04: "name the channels of the intercom … the matrix points"): typed on the
 *  M494's top screen (dot-keyboard.ts), kept in this browser, shown on its screen, the keys' strips, the IFB
 *  lists and the matrix. No name: LINE n. */
const NAMES_KEY = 'xtm.coms.names';
const names: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(NAMES_KEY) ?? '{}') ?? {}; } catch { return {}; } })();
const setName = (d: string, v: string) => {
  if (v) names[d] = v; else delete names[d];
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(names)); } catch { /* private window: this visit only */ }
};
const nice = (d: string) => names[d] ?? zoneName(d) ?? d.replace(/^(TB|LINE|PNL|STN|IFB|AUX|ZONE)(\d+)$/, '$1 $2');
/** the place's zone names as loudspeakers.ts keeps them */
const zonesNow = (): string | null => { try { return localStorage.getItem('xtm.coms.zones'); } catch { return null; } };
/** a ZONE key named as its M495 (the place's zone: MAINS, PRESS …), kept by loudspeakers.ts in xtm.coms.zones */
const zoneName = (d: string): string | undefined => {
  const m = /^ZONE(\d+)$/.exec(d);
  if (!m) return undefined;
  try { return (JSON.parse(localStorage.getItem('xtm.coms.zones') || '[]') as string[])[+m[1]! - 1]; } catch { return undefined; }
};
/** what a destination is, for its title: each kind of panel its module, an AUX the faders' bus */
const KIND_MODEL: Record<string, string> = { LINE: 'M7887 line', PNL: 'M7880 panel', STN: 'M7886 turret' };
const kindOf = (d: string): [Kind, number] | null => { const m = /^(LINE|PNL|STN)(\d)$/.exec(d); return m ? [m[1] as Kind, +m[2]!] : null; };
const whatIs = (d: string) => (kindOf(d) ? ` · ${KIND_MODEL[kindOf(d)![0]]} ${kindOf(d)![1]}` : /^AUX\d$/.test(d) ? ' · the faders\' AUX bus (before its M479)' : /^IFB\d$/.test(d) ? ' · straight into the IFB (its program ducks)' : /^ZONE\d+$/.test(d) ? ' · talk to this loudspeaker zone (its M495: the programme dips)' : '');
/** the router's transmitters on the matrix, by the names the router gives them (WebRouter SHORT_OUT) */
const ROUTER_NAME: Record<string, string> = { 'MXL67-1': 'Repeater', 'MXL67-2': '1 kHz', 'MXL67-3': '400 Hz', 'MXL67-4': 'Bit Spitter', 'MXL67-5': 'Network', 'MXL67-6': 'MoIP' };
/** The MATRIX's rows in sections (the M451's two, then each kind of panel, the router), split over its two halves after
 *  the panels (user, 2026-12-09: "8 announce turrets, then 8 panels then 8 module panels") */
const SRC_GROUPS: [string, string[]][] = [['', ['TALK', 'PROGRAM']],
  ...KINDS.map((k): [string, string[]] => [{ LINE: 'LINES · M7887', PNL: 'PANELS · M7880', STN: 'TURRETS · M7886' }[k], LINES.map((n) => `${k}${n}`)]),
  ['ROUTER', SOURCES.filter((x) => x.startsWith('MXL67'))]];
/** … and its columns, grouped under a header row */
const DEST_GROUPS: [string, string[]][] = [['TB', DESTS.filter((d) => d.startsWith('TB'))],
  ...KINDS.map((k): [string, string[]] => [{ LINE: 'LINES', PNL: 'PANELS', STN: 'TURRETS' }[k], LINES.map((n) => `${k}${n}`)]),
  ['PTY', ['PARTY']], ['IFB', DESTS.filter((d) => d.startsWith('IFB'))], ['AUX', DESTS.filter((d) => d.startsWith('AUX'))],
  ['ZONE', DESTS.filter((d) => d.startsWith('ZONE'))]];
/** the first column of each group: a rule down its left */
const GROUP_START = new Set(DEST_GROUPS.map(([, ds]) => ds[0]!));
const dB = (v: number) => (v <= -59.9 ? '−∞' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(Math.abs(v) < 10 && v % 1 ? 1 : 0)}`);

/* The keys (user, 2026-12-04: "in the coms I would like buttons like this … like swooped pyramids … one per talk
 * down … so each M494 has 8 like each module … and has a little screen that displays the input … same as xtm but
 * red"): the intercom key panel's square keys, black (the module's own pair white), faces like swooped pyramids,
 * the lamp IN the key (lit while it is down); their names in a red dot-matrix strip (the XTM's 5x7 display, red),
 * the column numbers on a yellow strip under them. */

/** Panel millimetres → a box over the panel (every COMS face is 40.64 wide, 128 … 4). */
const W = 40.64, TOP = 128, SPAN = 124;
/** the panel's width the screens are placed on: one module, or the lone panel's five (WIDE) */
let faceW = W;
const box = (x0: number, y0: number, x1: number, y1: number) =>
  `left:${((x0 / faceW) * 100).toFixed(2)}%;top:${(((TOP - y0) / SPAN) * 100).toFixed(2)}%;width:${(((x1 - x0) / faceW) * 100).toFixed(2)}%;height:${(((y0 - y1) / SPAN) * 100).toFixed(2)}%`;
/** Text the 5x7 font has (upper case; the rest a blank). */
const dmText = (t: string) => [...t.toUpperCase().replace(/[—–]/g, '-')].map((c) => (FONT_5X7[c] ? c : ' ')).join('');
/** A dot-matrix window: `cells` names side by side (one per column), or one line of text. Red, or yellow for a
 *  user's label (user, 2026-12-05: "IF IT's YELLOW dot matrix it is a user label"). */
export function screen(x0: number, y0: number, x1: number, y1: number, cells: string[], title = '', width = 0, ink: 'red' | 'yellow' = 'red', rows: 1 | 2 = 1): string {
  // every cell as wide as `width` characters (the windows of a kind keep one size of letter)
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
  const vbw = lines[0].length * 6.2 + 2, vbh = 9 * rows;
  const dots = lines.map((line, r) => renderDotMatrix(line, 1.6, 1 + r * 9, 1, ink === 'yellow' ? DM_YELLOW : '#ff3b2f', ink === 'yellow' ? '#2a2304' : '#2a0907')).join('');
  return `<div class="coms-screen${ink === 'yellow' ? ' coms-yellow' : ''}" style="${box(x0, y0, x1, y1)}" title="${esc(title || cells.join(' · '))}"><svg viewBox="0 0 ${vbw} ${vbh}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${dots}</svg></div>`;
}
/** A dot-matrix window of two lines (user, 2026-12-06: "I think we can afford 2 lines of 8"): `text` broken after
 *  `per` characters (at a space when there is one). */
function screen2(x0: number, y0: number, x1: number, y1: number, text: string, title: string, per = 8, ink: 'red' | 'yellow' = 'yellow'): string {
  const t = dmText(text).trim();
  let cut = t.length > per ? t.lastIndexOf(' ', per) : t.length;
  if (cut <= 0) cut = Math.min(per, t.length);
  const rows = [t.slice(0, cut).trim(), t.slice(cut).trim().slice(0, per)];
  const cw = per * 6.2 + 2, vbw = cw, vbh = 18;
  const on = ink === 'yellow' ? DM_YELLOW : '#ff3b2f', off = ink === 'yellow' ? '#2a2304' : '#2a0907';
  const dots = rows.map((r, i) => renderDotMatrix(r.padEnd(per, ' '), (cw - per * 6.2) / 2 + 1.6, 1 + i * 9, 1, on, off)).join('');
  return `<div class="coms-screen${ink === 'yellow' ? ' coms-yellow' : ''}" style="${box(x0, y0, x1, y1)}" title="${esc(title)}"><svg viewBox="0 0 ${vbw} ${vbh}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${dots}</svg></div>`;
}
/** The strips' labels and their tape (user, 2026-12-06: "red orange yellow and the colours"; 2026-12-07: "randomly
 *  torn piece of MASKING TAPE", "COLOURS", "TEXT", "a pencil"): by strip cell, kept in this browser
 *  (the XTM's src/modules/masking-tape.ts). */
const tapes = tapeStore('xtm.coms');
/** A strip under a bank of keys: a piece of masking tape per column, its number or the label written on it (a
 *  click: write, colour or draw on it). */
const numbers = (x0: number, y0: number, x1: number, y1: number, nums: string[], id = '') =>
  `<div class="coms-nums" style="${box(x0, y0, x1, y1)}">${nums.map((n, i) =>
    maskingTape(id ? tapes : null, id ? `${id}.${i}` : '', n, { cls: 'coms-tape', seed: `${id || box(x0, y0, x1, y1)}.${i}` })).join('')}</div>`;
/** Put the extras (screens, strips) on a panel. */
const onPanel = (html: string, extra: string) => html.replace(/<\/div>$/, `${extra}</div>`);
/** The panel's push buttons as intercom keys: square, the facets, the lamp in the key (not in a lower key). */
const keyify = (html: string, lower: (key: string) => boolean = () => false) =>
  html.replace(/<button type="button" class="ir-p ir-push ir-push-(\w+)([^"]*)" ([^>]*)><\/button>/g, (_m, col: string, act: string, rest: string) => {
    const key = /data-ir-key="([^"]+)"/.exec(rest)?.[1] ?? '';
    const lo = lower(key);
    return `<button type="button" class="ir-p ir-push ir-push-${col}${act} coms-key coms-key-${col === 'white' ? 'white' : 'black'}${lo ? ' coms-key-lo' : ''}" ${rest}>${lo ? '' : '<i class="coms-led"></i>'}</button>`;
  });

/** A key with its name in a red window beside it, the lamp in the key. */
const keyRow = (key: string, label: string, y: number, colour: 'red' | 'white' | 'black', value?: number): PanelItem[] => [
  { kind: 'push', key, label, at: [8, y], d: 7.5, colour: colour === 'white' ? 'white' : 'black', value },
];
const rowScreen = (label: string, y: number) => screen(14, y + 2.6, 37.6, y - 2.6, [label], '', 8);
const knob = (key: string, label: string, y: number, min: number, max: number, scale: [number, string][], unit = 'dB'): PanelKnob => ({
  kind: 'knob', key, label, at: [20.3, y], d: 10, min, max, step: 0.5, unit, scale, fmt: (v) => `${dB(v)} dB`,
});

const THRESHOLD = knob('threshold_db', 'THRESHOLD', 88, -40, 0, [[-40, '−40'], [-20, '−20'], [0, '0']]);
const LEVEL = knob('level_db', 'LEVEL', 64, -20, 10, [[-20, '−20'], [0, '0'], [10, '+10']]);
const COL3 = [8.4, 20.3, 32.2];
const M451_ROUTES = ['TB1', 'TB2', 'TB3', 'TB4', 'PARTY', 'ALL'] as const;
const M451_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...keyRow('op_talk', 'OPERATOR', 120, 'white'),
    ...keyRow('prod_talk', 'PRODUCER', 109, 'white'),
    THRESHOLD, { kind: 'text', at: [20.3, 78.5], s: 'THRESHOLD', size: 2.2 },
    { kind: 'led', label: 'compressing', at: [35, 94], colour: 'amber', meter: 'gr' },
    LEVEL, { kind: 'text', at: [20.3, 54.5], s: 'LEVEL', size: 2.2 },
    ...keyRow('slate', 'SLATE', 46, 'black'),
    // the routing keys, one per talk bus: each a crosspoint of the talk; ALL (white): every bus at once
    ...M451_ROUTES.map((k, i): PanelItem => ({ kind: 'push', key: `to_${k}`, label: `TALK to ${k}`, at: [COL3[i % 3]!, i < 3 ? 30 : 13], d: 7.5, colour: k === 'ALL' ? 'white' : 'black' })),
  ],
};
const M451_EXTRA = rowScreen('OPERATOR', 120) + rowScreen('PRODUCER', 109) + rowScreen('SLATE', 46)
  + screen(2.5, 40.5, 38.1, 33.5, ['TB1', 'TB2', 'TB3'], '', 4, 'red', 2) + screen(2.5, 23.5, 38.1, 16.5, ['TB4', 'PRTY', 'ALL'], '', 4, 'red', 2);

/** A coms line (the M494), a key panel: its input on a little screen at the top; under it TALK and CUE LEVEL, CUE
 *  (PROGRAM down the line), the RX and TX lamps over the knobs' left edges, names to their right (user, 2026-12-04: "cue and levels and indicators above";
 *  2026-12-10: "the bul should be to the left edge of the pot"); then three rows of three (user, 2026-12-04: "3 rows of 3"): one
 *  cell per coms line, the ninth ALL (every other line at once), each a split pair: the upper key (its lamp in it) TALKs to that line (this line → it), the
 *  lower LISTENs (it → this line); its own column the white pair: PARTY (this line on the party bus) over TALK (the
 *  M451 down this line), at the bottom. */
const lineKnob = (key: string, label: string, y: number) => knob(key, label, y, -60, 10, [[-60, '−∞'], [-20, '−20'], [0, '0'], [10, '+10']]);
/** the banks 10 % larger (user, 2026-12-08: "all 10 % larger": keys, name screens, number tapes), about each bank's
 *  centre, the rows a little further apart to keep their gaps */
const BS = 1.1, BC = 20.32;
const BANK_X = COL3.map((x) => BC + (x - BC) * BS);
const BANK_D = 7.2 * BS;
/** the strips' half width (2.3 … 38.4 before), from the panel's middle */
const BANK_HW = 18.05 * BS;
/** the rows of three, by centre: names strip top, upper key, lower key, number strip */
// the bottom row down to kiss the bottom screw, the middle one between, so a silk line fits under each strip of tape
// (user, 2026-12-09: "the bottom row can kiss the screw", "a silk screen white line splitting the masking tape from
// the top display")
const BANKS = [71, 43, 15].map((c) => ({ names: c + 9.3 * BS, up: c + 1.7 * BS, lo: c - 5.9 * BS, nums: c - 9.9 * BS }));
/** the cells, line order, three a row; the ninth: ALL */
const CELLS = [...LINES, 'ALL'] as const;
/** the levels and CUE above the rows; the lamps over the knobs' left edges */
const KNOB_Y = 106, CUE_Y = 89, LAMP_Y = 115.5;
const m494Panel = (n: number): Panel => ({
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...CELLS.flatMap((m, i): PanelItem[] => {
      const b = BANKS[Math.floor(i / 3)]!, x = BANK_X[i % 3]!;
      return m === 'ALL'
        ? [{ kind: 'push', key: 'talk_all', label: 'TALK to every line', at: [x, b.up], d: BANK_D, colour: 'black' },
          { kind: 'push', key: 'listen_all', label: 'LISTEN to every line', at: [x, b.lo], d: BANK_D, colour: 'black' }]
        : m === n
        ? [{ kind: 'push', key: 'party', label: 'PARTY: this line on the party bus', at: [x, b.up], d: BANK_D, colour: 'white' },
          { kind: 'push', key: 'talk', label: 'TALK: the M451 down this line', at: [x, b.lo], d: BANK_D, colour: 'white' }]
        : [{ kind: 'push', key: `to_LINE${m}`, label: `TALK to LINE ${m}`, at: [x, b.up], d: BANK_D, colour: 'black' },
          { kind: 'push', key: `from_LINE${m}`, label: `LISTEN to LINE ${m}`, at: [x, b.lo], d: BANK_D, colour: 'black' }];
    }),
    { ...lineKnob('talk_db', 'TALK LEVEL', KNOB_Y), at: [10.6, KNOB_Y], d: 8 }, { kind: 'text', at: [10.6, KNOB_Y - 9.5], s: 'TALK', size: 2.1 },
    { ...lineKnob('cue_db', 'CUE LEVEL', KNOB_Y), at: [30, KNOB_Y], d: 8 }, { kind: 'text', at: [30, KNOB_Y - 9.5], s: 'CUE', size: 2.1 },
    { kind: 'push', key: 'cue', label: 'CUE: PROGRAM down this line', at: [8, CUE_Y], d: 7.5, colour: 'black' },
    // each lamp at its pot's left edge, its name to the right (user, 2026-12-10: "the rx light should be on the left and
    // the tx and rx to the right of the bul", "the bul should be to the left edge of the pot")
    { kind: 'led', label: 'receiving', at: [8.9, LAMP_Y], colour: 'green', meter: 'rx' }, { kind: 'text', at: [13.4, LAMP_Y - 0.6], s: 'RX', size: 1.8 },
    { kind: 'led', label: 'transmitting', at: [28.3, LAMP_Y], colour: 'red', meter: 'tx' }, { kind: 'text', at: [32.8, LAMP_Y - 0.6], s: 'TX', size: 1.8 },
  ],
});
const M494_PANELS = LINES.map((n) => m494Panel(n));

/**
 * A line alone at its own address (PANEL): the M7880 (user, 2026-12-06), five modules wide, everything twice the size (user, 2026-12-06: "when the
 * intercom is in full screen mode... the buttons should be 2X in size spread across M494-1 2 3 4 5 modules"): the name
 * across the top, the levels, lamps and CUE under it, then the nine cells in one row, a names screen and a yellow strip
 * per three as on the module.
 */
const WIDE = 5, WW = W * WIDE;
const WCELL = WW / 9, wx = (i: number) => WCELL * (i + 0.5);
const WB = { names: 73, up: 57, lo: 41, nums: 28 };
const m494Wide = (n: number): Panel => ({
  w: WW, top: 128, bottom: 4,
  items: [
    ...CELLS.flatMap((m, i): PanelItem[] => {
      const x = wx(i), d = 14.4;
      return m === 'ALL'
        ? [{ kind: 'push', key: 'talk_all', label: 'TALK to every panel', at: [x, WB.up], d, colour: 'black' },
          { kind: 'push', key: 'listen_all', label: 'LISTEN to every panel', at: [x, WB.lo], d, colour: 'black' }]
        : m === n
        ? [{ kind: 'push', key: 'party', label: 'PARTY: this panel on the party bus', at: [x, WB.up], d, colour: 'white' },
          { kind: 'push', key: 'talk', label: 'TALK: the M451 down to this panel', at: [x, WB.lo], d, colour: 'white' }]
        : [{ kind: 'push', key: `to_PNL${m}`, label: `TALK to PANEL ${m}`, at: [x, WB.up], d, colour: 'black' },
          { kind: 'push', key: `from_PNL${m}`, label: `LISTEN to PANEL ${m}`, at: [x, WB.lo], d, colour: 'black' }];
    }),
    { ...lineKnob('talk_db', 'TALK LEVEL', 104), at: [26, 104], d: 16 }, { kind: 'text', at: [26, 86.5], s: 'TALK', size: 3.6 },
    { ...lineKnob('cue_db', 'CUE LEVEL', 104), at: [66, 104], d: 16 }, { kind: 'text', at: [66, 86.5], s: 'CUE', size: 3.6 },
    { kind: 'led', label: 'receiving', at: [43, 118], colour: 'green', meter: 'rx', size: 7 }, { kind: 'text', at: [36.4, 117.4], s: 'RX', size: 3.6 },
    { kind: 'led', label: 'transmitting', at: [83, 118], colour: 'red', meter: 'tx', size: 7 }, { kind: 'text', at: [76.4, 117.4], s: 'TX', size: 3.6 },
    { kind: 'push', key: 'cue', label: 'CUE: PROGRAM (or its own CUE input) to this panel', at: [116, 100], d: 15, colour: 'black' },
  ],
});
const M494_WIDE = LINES.map((n) => m494Wide(n));
const m494WideExtra = (n: number) => {
  const rx = coms.s.rx[`pnl${n}` as RxSlot];
  const input = coms.online ? (rx?.label || rx?.flow || '-') : 'NO TAP';
  const name = names[`PNL${n}`]; // the M7880 panel's own name (user, 2026-12-09: "the announcer turrets and the panels and the intercoms are all different panels")
  return screen2(100, 127, 200, 113, name ?? input, `PANEL ${n}${name ? ` ${name}` : ''} receives: ${input} (click: name it)`, 8)
    .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="PNL${n}" data-coms-max="16" role="button" tabindex="0"`)
    + [0, 1, 2].map((k) => {
      const ms = CELLS.slice(k * 3, k * 3 + 3), x0 = WCELL * 3 * k + 1.2, x1 = WCELL * 3 * (k + 1) - 1.2;
      return screen(x0, WB.names + 6.2, x1, WB.names - 7.4, ms.map((m) => (m === n ? 'PRTY' : m === 'ALL' ? 'ALL' : shortName('PNL', m))), '', 4, 'red', 2)
        // the tape three lines tall (user, 2026-12-09: "masking tape should be 3 lines"): room to write who is on the key
        // (the tapes stay where they were written: keyed LINE<n>, the M7880's since it was LINE n's)
        + numbers(x0, WB.nums + 3, x1, WB.nums - 15, ms.map((m) => (m === 'ALL' ? '' : String(m))), `LINE${n}.${k}`).replace('class="coms-nums"', 'class="coms-nums coms-nums3"');
    }).join('')
    + cueScreen('PNL', n, 127, 105, 200, 95)
    + rxHit('PNL', n, 35, 124, 51, 108);
};
/**
 * The M7886 announcer turret (the panel in the 1994 TV broadcast intercom photos): four modules wide, the speaker grille top
 * left, MIC over its ON key, OFF and TALKBACK under them, the three levels along the foot, the WBS badge bottom right.
 */
const SW = W * 4;
const STN_KNOB = (key: string, label: string, x: number): PanelItem => ({ ...lineKnob(key, label, 34), at: [x, 34], d: 15 });
const STN_PANEL: Panel = {
  w: SW, top: 128, bottom: 4,
  items: [
    { kind: 'text', at: [118, 113], s: 'MIC', size: 3.4 },
    { kind: 'push', key: 'mic_on', label: 'MIC ON: the turret talks (its own STN row on the MATRIX)', at: [118, 100], d: 15, colour: 'white' },
    // its own mic's input, a click on the RX lamp (user, 2026-12-09: each panel its own receive)
    { kind: 'led', label: 'receiving', at: [145, 113], colour: 'green', meter: 'rx' }, { kind: 'text', at: [140.2, 112.1], s: 'RX', size: 2.6 },
    { kind: 'text', at: [118, 88.5], s: 'ON', size: 3.4 },
    { kind: 'push', key: 'mic_off', label: 'MIC OFF', at: [118, 72], d: 15, colour: 'black' },
    { kind: 'text', at: [118, 60.5], s: 'OFF', size: 3.4 },
    { kind: 'push', key: 'talkback', label: 'TALKBACK: hold to talk (momentary)', at: [145, 72], d: 15, colour: 'black' },
    { kind: 'text', at: [145, 60.5], s: 'TALKBACK', size: 3.4 },
    STN_KNOB('spk_db', 'SPEAKER LEVEL', 20), { kind: 'text', at: [20, 20.5], s: 'SPEAKER LEVEL', size: 3 },
    STN_KNOB('hs_l_db', 'HEADSET L', 46), { kind: 'text', at: [46, 20.5], s: 'L', size: 3 },
    STN_KNOB('hs_r_db', 'HEADSET R', 72), { kind: 'text', at: [72, 20.5], s: 'R', size: 3 },
    { kind: 'text', at: [59, 14], s: 'HEADSET', size: 3 },
  ],
};
/** The M755 TALLY beside turret n: one big lamp (green: mic off, RED: mic on, on air; yellow: TALKBACK held) and FLICK. */
const TALLY_PANEL: Panel = {
  w: W, top: 128, bottom: 4,
  items: [
    { kind: 'push', key: 'flick', label: 'FLICK: blink the tally light (while held)', at: [W / 2, 40], d: 15, colour: 'black' },
    { kind: 'text', at: [W / 2, 28.5], s: 'FLICK', size: 3.4 },
  ],
};
/** the big lamp: mic on lights it red (user, 2026-12-12: "MIC on is RED... mic off is green"), TALKBACK yellow over it; unlit it shows green */
const tallyExtra = (n: number) =>
  `<div class="coms-tally" data-ir-lamp="mic" style="${box(4.3, 118, 36.3, 54)}" title="${esc(`TALLY: announcer ${n}'s mic (red on, yellow talkback, green off)`)}"><i class="coms-tally-tb" data-ir-lamp="tb"></i></div>`;
/** FLICK: the tally blinks while the key is held, three blinks at least */
const FLICK_MIN_MS = 900;
function flick(lamp: HTMLElement | null, held?: Promise<void>): void {
  if (!lamp) return;
  lamp.classList.add('coms-flick');
  const t0 = performance.now();
  void (held ?? Promise.resolve()).then(() => setTimeout(() => lamp.classList.remove('coms-flick'), Math.max(0, FLICK_MIN_MS - (performance.now() - t0))));
}

/** the grille, the turret's name (yellow: a user's label), its RX pick and the badge */
const stnExtra = (n: number) => {
  const name = names[`STN${n}`] ?? ''; // the turret's own name (not the line's, nor the M7880's)
  return `<div class="coms-grille" style="${box(9, 118, 93, 50)}" aria-hidden="true"></div>`
    // yellow = the user's label: click it to name the turret (user, 2026-12-09: "if its yellow you can change the name"),
    // its own name (STN n), not its line's
    + screen2(100, 127, 160, 118, name || `TURRET ${n}`, `M7886 turret ${n}${name ? `: ${name}` : ''} (click: name it)`, 8)
      .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="STN${n}" data-coms-max="16" role="button" tabindex="0"`)
    + rxHit('STN', n, 138, 117.5, 152, 105)
    // a piece of masking tape four rows tall over the badge (user, 2026-12-10: "the turret needs a 4 row piece of tape as well")
    + numbers(92, 54, 157, 22, [''], `STN${n}.tape`).replace('class="coms-nums"', 'class="coms-nums coms-nums4"')
    + `<div class="coms-badge" style="${box(131, 17, 157, 9)}" aria-label="Ward-Beck Systems"><svg class="coms-badge-wbs" viewBox="0 0 74 22" aria-hidden="true"><path d="${WBS_LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></svg>`
    // the MXL theme wears the MXL logo (user, 2026-12-10: "in the turrets all MXL logos")
    + `<svg class="coms-badge-mxl" viewBox="0 0 74 22" aria-hidden="true"><rect x="1.5" y="1.5" width="71" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="37" y="16.6" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="900" letter-spacing="1" fill="currentColor">MXL</text></svg></div>`; // the logo, not lettering (user, 2026-12-09: "these need logos")
};

/** each kind's receiver and CUE input (LINE n: line<n>, cue<n>; PNL n: pnl<n>, pnlcue<n>; STN n: stn<n>, no CUE) */
const rxSlot = (k: Kind, n: number) => `${k.toLowerCase()}${n}` as RxSlot;
const cueSlot = (k: Kind, n: number) => (k === 'PNL' ? `pnlcue${n}` : `cue${n}`) as RxSlot;
/** what each kind is called on a list's title */
const KIND_WORD: Record<Kind, string> = { LINE: 'LINE', PNL: 'PANEL', STN: 'TURRET' };
/** What a line's or panel's CUE sends (user, 2026-12-06: "the CUE is the input for this user's panel"): its own input, else PROGRAM. */
const cueName = (k: Kind, n: number) => {
  const c = coms.s.rx[cueSlot(k, n)];
  return c?.flow ? (c.label || c.flow) : 'PROGRAM';
};
/** The CUE screen: what CUE sends; a click, the list of inputs (a drop-down at the CUE in place of the RECEIVERS drawer). */
const cueScreen = (k: Kind, n: number, x0: number, y0: number, x1: number, y1: number, width = 8) =>
  screen(x0, y0, x1, y1, [cueName(k, n).slice(0, width)], `CUE sends ${cueName(k, n)} (click: choose its input)`, width)
    .replace('class="coms-screen"', `class="coms-screen coms-pick" data-coms-pick="${cueSlot(k, n)}" role="button" tabindex="0"`);
/** Over the RX lamp and its name: a click, the list of what this panel receives (user, 2026-12-06: "this needs an input …
 *  it could be the sound card … or anything as a tx input"); each panel its own (LINE n, PNL n, STN n). */
const rxHit = (k: Kind, n: number, x0: number, y0: number, x1: number, y1: number) => {
  const rx = coms.s.rx[rxSlot(k, n)];
  return `<div class="coms-pick coms-rx-hit" data-coms-pick="${rxSlot(k, n)}" role="button" tabindex="0" style="${box(x0, y0, x1, y1)}" title="${esc(`RX: ${KIND_WORD[k]} ${n} receives ${rx?.flow ? (rx.label || rx.flow) : 'nothing'} (click: choose its input)`)}"></div>`;
};
/** every panel of its kind but this one, as crosspoint names */
const others = (k: Kind, n: number) => LINES.filter((m) => m !== n).map((m) => `${k}${m}`);
/** A panel's name on a key: its name, else what it receives, short; else its number. */
const shortName = (k: Kind, m: number) => {
  const l = names[`${k}${m}`] ?? coms.s.rx[rxSlot(k, m)]?.label ?? '';
  // up to 8 letters, two rows of 4 on the key (screen rows 2)
  const t = dmText(l).trim().replace(/\s+/g, ' ');
  return t ? t.slice(0, 9) : `${k[0]}${m}`;
};
const m494Extra = (n: number) => {
  const rx = coms.s.rx[`line${n}` as RxSlot];
  const input = coms.online ? (rx?.label || rx?.flow || '-') : 'NO TAP';
  const name = names[`LINE${n}`];
  return screen(2.5, 125.5, 38.1, 120.5, [(name ?? input).slice(0, 10)], `LINE ${n}${name ? ` ${name}` : ''} receives: ${input} (click: name it)`, 10, 'yellow')
    .replace('class="coms-screen coms-yellow"', `class="coms-screen coms-yellow coms-name" data-coms-name="LINE${n}" role="button" tabindex="0"`)
    + BANKS.map((b, k) => {
      const ms = CELLS.slice(k * 3, k * 3 + 3);
      return screen(BC - BANK_HW, b.names + 3.2 * BS, BC + BANK_HW, b.names - 3.6 * BS, ms.map((m) => (m === n ? 'PRTY' : m === 'ALL' ? 'ALL' : shortName('LINE', m))), '', 4, 'red', 2)
        + numbers(BC - BANK_HW, b.nums + 1.4 * BS, BC + BANK_HW, b.nums - 1.6 * BS, ms.map((m) => (m === 'ALL' ? '' : String(m))), `LINE${n}.${k}`)
        // the silk line between this row's tape and the next row's screen, 80 % wide
        + (BANKS[k + 1] ? `<i class="coms-silk" style="${box(BC - BANK_HW * 0.8, (b.nums - 1.6 * BS + BANKS[k + 1].names + 3.2 * BS) / 2 + 0.15, BC + BANK_HW * 0.8, (b.nums - 1.6 * BS + BANKS[k + 1].names + 3.2 * BS) / 2 - 0.15)}"></i>` : '');
    }).join('')
    + cueScreen('LINE', n, 14, CUE_Y + 2.6, 37.6, CUE_Y - 2.6)
    + rxHit('LINE', n, 6.4, 120, 15.4, 109);
};

/** The headphone interrupt (user, 2026-12-04: "this needs 5 inputs for interrupt order … this is a gate that opens …
 *  interrupt order not just interrupt from"): INTERRUPT ORDER, five inputs, each a gate (its lamp lit while open), the
 *  first open one in the order heard; each a red screen, a click or a right click assigns it. Then how far the
 *  program goes DOWN, the INTERRUPT lamp. */
const IFB_ORDER = 5;
const DEPTH = knob('depth_db', 'DOWN', 48, -40, 0, [[-40, '−40'], [-24, '−24'], [-12, '−12'], [0, '0']]);
const orderY = (j: number) => 115 - j * 10;
const IFB_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    { kind: 'text', at: [20.3, 124], s: 'INTERRUPT ORDER', size: 2 },
    ...Array.from({ length: IFB_ORDER }, (_, j): PanelItem[] => [
      { kind: 'text', at: [4.2, orderY(j) - 0.8], s: String(j + 1), size: 2.6 },
      { kind: 'led', label: `gate ${j + 1} open`, at: [9.2, orderY(j)], colour: 'green', meter: `open${j}` },
    ]).flat(),
    DEPTH, { kind: 'text', at: [20.3, 38.5], s: 'PROGRAM DOWN', size: 2.1 },
    // INTERRUPT a big square lamp, like the M490's CH ON (user, 2026-12-04: "interrupt larger square with radius button")
    { kind: 'led', label: 'interrupting', at: [20.3, 22], colour: 'amber', meter: 'keyed', size: 11, square: true }, { kind: 'text', at: [20.3, 13.5], s: 'INTERRUPT', size: 2.1 },
    // the RETURN (user, 2026-12-08: "Each IFB needs a return"): lit while the talent's talkback comes back
    { kind: 'led', label: 'return', at: [35.5, 22], colour: 'green', meter: 'ret' }, { kind: 'text', at: [35.5, 17.5], s: 'RET', size: 1.8 },
  ],
};
/** An interrupt input's name for its screen: TB 1, PARTY, LINE 3, the router's names. */
const inputName = (v: string) => (!v ? '-' : ROUTER_NAME[v] ?? (v === 'TALK' ? 'TALK' : v === 'PROGRAM' ? 'PROGRAM' : nice(v)));
/** An IFB's order; from a TAP before the order, its one bus first and the other buses after. */
const orderOf = (n: number): string[] => {
  const f = coms.s.ifb[n - 1];
  return f?.order ?? (f ? [f.bus, ...BUSES.filter((b) => b !== f.bus)] : []);
};
/** The five screens, each assignable (data-coms-order="n:j"), the one heard glowing. */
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
/** What an interrupt can be: the buses, the M451's talk and the program, the lines, the router's transmitters. */
const orderChoices = (): DotChoice[] => {
  const all = coms.s.ifb_inputs?.length ? coms.s.ifb_inputs : [...BUSES, ...SOURCES];
  return [{ value: '', label: '- none -' }, ...all.map((v): DotChoice => ({
    value: v, label: inputName(v),
    group: BUSES.includes(v) ? 'BUSES' : v.startsWith('LINE') ? 'INTERCOM LINES' : v.startsWith('PNL') ? 'PANELS' : v.startsWith('STN') ? 'TURRETS' : v.startsWith('MXL67') ? 'ROUTER' : 'M451',
  }))];
};

/** TEST VU (user, 2026-12-05: "a test vu meters"): two modules of two edgewise VUs (the M466M / M467 movement), each
 *  on any point of the intercom: a bus, a line's RX (what comes back) or TX (what goes down it), the M451's talk, the
 *  program, the router's transmitters, the IFBs. The red screen over each says what it reads; a click picks
 *  (kept in this browser). 0 VU = −18 dBFS (docs/METERS.md). */
const TEST_KEY = 'xtm.coms.testvu';
const testOn: string[] = (() => {
  const d = ['dst:TB1', 'dst:TB2', 'dst:TB3', 'dst:TB4'];
  try { const v = JSON.parse(localStorage.getItem(TEST_KEY) ?? 'null'); return Array.isArray(v) && v.length === 4 ? v : d; } catch { return d; }
})();
const setTest = (i: number, v: string) => {
  testOn[i] = v;
  try { localStorage.setItem(TEST_KEY, JSON.stringify(testOn)); } catch { /* private window: this visit only */ }
};
/** what a test point reads, dBFS */
const testDbfs = (v: string): number => {
  const [k, n] = [v.slice(0, 3), v.slice(4)];
  if (k === 'src') return coms.s.src_dbfs[n] ?? -120;
  if (k === 'dst') return coms.s.dst_dbfs[n] ?? -120;
  if (k === 'ifb') return coms.s.ifb[+n - 1]?.dbfs ?? -120;
  return -120;
};
const testName = (v: string): string => {
  const [k, n] = [v.slice(0, 3), v.slice(4)];
  if (k === 'ifb') return `IFB ${n}`;
  if (kindOf(n)) return `${nice(n).slice(0, 6)} ${k === 'src' ? 'RX' : 'TX'}`;
  return ROUTER_NAME[n] ?? nice(n);
};
const testChoices = (): DotChoice[] => [
  ...BUSES.map((b): DotChoice => ({ value: `dst:${b}`, label: testName(`dst:${b}`), group: 'BUSES' })),
  ...KINDS.flatMap((k) => LINES.flatMap((n): DotChoice[] => [{ value: `src:${k}${n}`, label: testName(`src:${k}${n}`), group: KIND_GROUP[k] }, { value: `dst:${k}${n}`, label: testName(`dst:${k}${n}`), group: KIND_GROUP[k] }])),
  { value: 'src:TALK', label: 'TALK', group: 'M451' }, { value: 'src:PROGRAM', label: 'PROGRAM', group: 'M451' },
  ...IFBS.map((n): DotChoice => ({ value: `ifb:${n}`, label: `IFB ${n}`, group: 'IFB' })),
  ...SOURCES.filter((x) => x in ROUTER_NAME).map((x): DotChoice => ({ value: `src:${x}`, label: ROUTER_NAME[x]!, group: 'ROUTER' })),
];
const KIND_GROUP: Record<Kind, string> = { LINE: 'INTERCOM LINES', PNL: 'PANELS', STN: 'TURRETS' };
const TEST_X = [11, 29.6];
/** each VU the M467's size on screen (user, 2026-12-05: "these vertical meters should always be the same size as the
 *  M467"): its 22 × 80 mm on a 55.49 mm panel, scaled to this 40.64 mm one; under the screen that names it */
const M467_VU = vuSize(40.64);
/** module m's two VUs read test points 2m and 2m + 1 (the second module's are VU 3 and 4, not 1 and 2 again) */
const testPanel = (m: number): Panel => ({
  w: 40.64, top: 128, bottom: 4,
  items: TEST_X.map((x, j): PanelItem => ({ kind: 'vu', at: [x, 116 - M467_VU[1] / 2], w: M467_VU[0], h: M467_VU[1], meter: `test${m * 2 + j}` })),
});
const testExtra = (m: number) => TEST_X.map((x, j) => {
  const i = m * 2 + j;
  // the two names stacked, each a full-width line of 16 across the 1.6" face (user, 2026-12-10: "USE THE SPACE";
  // "stack these and make the dot matrix full width"): the left VU's at the top, the right's at the bottom (user,
  // 2026-12-12: "stack one at the top and one at the bottom")
  const [y0, y1] = j ? [9.8, 6] : [125.6, 121.8];
  return screen(1.4, y0, 39.24, y1, [testName(testOn[i]!)], `VU ${i + 1}: ${testName(testOn[i]!)} (click: pick what it reads)`, 16, 'red', 1)
    .replace('class="coms-screen"', `class="coms-screen coms-test" data-coms-test="${i}" role="button" tabindex="0" aria-haspopup="listbox"`);
}).join('');

/** A knob's value and what turning it sends, by module and key. */
function knobOf(mod: string, key: string): { k: PanelKnob; get: () => number; set: (v: number) => void } | null {
  const s = coms.s;
  if (mod === 'M451' && key === 'threshold_db') return { k: THRESHOLD, get: () => s.threshold_db, set: (v) => coms.set({ threshold_db: v }) };
  if (mod === 'M451' && key === 'level_db') return { k: LEVEL, get: () => s.level_db, set: (v) => coms.set({ level_db: v }) };
  const line = /^(M494|M7880)\.(\d)$/.exec(mod);
  if (line) {
    const dst = `${line[1] === 'M7880' ? 'PNL' : 'LINE'}${line[2]}`, src = key === 'talk_db' ? 'TALK' : 'PROGRAM';
    return { k: lineKnob(key, key === 'talk_db' ? 'TALK LEVEL' : 'CUE LEVEL', 0), get: () => coms.xp(src, dst).db, set: (v) => coms.set({ xp: { src, dst, db: v } }) };
  }
  const stn = /^M7886\.(\d)$/.exec(mod);
  if (stn && (key === 'spk_db' || key === 'hs_l_db' || key === 'hs_r_db')) {
    const n = +stn[1]!, label = key === 'spk_db' ? 'SPEAKER LEVEL' : key === 'hs_l_db' ? 'HEADSET L' : 'HEADSET R';
    return { k: lineKnob(key, label, 0), get: () => s.stn[n - 1]?.[key] ?? 0, set: (v) => coms.set({ stn: { n, [key]: v } }) };
  }
  const ifb = /^IFB(\d)$/.exec(mod);
  if (ifb && key === 'depth_db') { const n = +ifb[1]; return { k: DEPTH, get: () => s.ifb[n - 1]?.depth_db ?? -24, set: (v) => coms.set({ ifb: { n, depth_db: v } }) }; }
  return null;
}

/** Turret n's mic chain (the TAP's COMS chain_module): gate, EQ, compressor and its meter; ids M467.<40+n> … */
const chainFaces = (n: number): InsertFace[] => [
  { ...M467, id: `M467.${40 + n}` }, { ...M462B, id: `M462B.${40 + n}` }, { ...M466, id: `M466.${40 + n}` }, m466m(`M466.${40 + n}`),
];
/** an event on a turret's chain: its own rack (InsertRack) handles it, not the INTERCOM */
/** A part's top-level elements (a turret's part is the turret and its TALLY), as markup; known parts remembered. */
const pieceMemo = new Map<string, string[]>();
const pieces = (h: string): string[] => {
  let p = pieceMemo.get(h);
  if (!p) {
    const t = document.createElement('template');
    t.innerHTML = h;
    p = Array.from(t.content.children, (c) => c.outerHTML);
    if (pieceMemo.size > 400) pieceMemo.clear();
    pieceMemo.set(h, p);
  }
  return p;
};
const onChain = (e: Event | Element): boolean => !!((e instanceof Element ? e : e.target) as Element | null)?.closest?.('.coms-chain');

/** Which modules a view draws: the COMS rack (M451, lines, MATRIX), or the two IFBs (the Monitoring rack's). */
export interface ComsViewOptions { part?: 'coms' | 'ifb' }

export class ComsView {
  private dragging = false;
  /** what the lamps last drew from: the client's answer count, the rack's element */
  private stamp = -1;
  private drawn: Element | null = null;
  /** each turret's mic chain: its own element (display: contents) kept across draws, its rack driving it */
  private chains: HTMLElement[] = [];
  /** the turrets whose chain shows a module's deep settings: the turret makes way for them (its rack's first place) */
  private deepChain = new Set<number>();
  /** each turret as last drawn (kept while its chain's deep settings stand in its place) */
  private stnParts: string[] = [];
  constructor(private el: HTMLElement, private opts: ComsViewOptions = {}) {}

  build(): this {
    installKnobDefs();
    // lazy: polled and drawn only while on screen (the IFBs' element is display: contents, it has no box: its rack's bay is watched)
    const seen = (this.opts.part === 'ifb' ? this.el.parentElement : null) ?? this.el;
    // drawn when on screen, else once when next shown (#66: a hidden INTERCOM redrew on every poll of the racks)
    let owed = false;
    const due = () => { if (isShown(seen)) this.render(); else owed = true; };
    // on show: what it owes, or anything it was not drawn with (a redraw skipped under a label being written or a knob
    // in the hand owes nothing; the place's zone names may have come then)
    onShown(seen, (on) => { if (on && (owed || this.zonesDrawn !== zonesNow())) { owed = false; this.render(); } });
    coms.onChange(due);
    onPanels(due); // a line moved out to its own window, or back
    coms.watch(seen);
    racks.onChange(due); // the flows the receivers offer
    addEventListener('xtm-coms-zones', due); // the place's loudspeaker zones named (the MATRIX's ZONE columns)
    racks.watch(seen);
    // the turrets' chains (not in the Monitoring rack's IFBs, nor a lone panel's window)
    if (this.opts.part !== 'ifb' && !PANEL) {
      this.chains = LINES.map((n) => {
        const c = document.createElement('div');
        c.className = 'coms-chain';
        c.dataset.comsChain = String(n);
        new InsertRack(c, chainFaces(n), 'TR', { seen, rack: n, places: 4, deepBreak: n === 1 ? 'page' : 'rack',
          onDeep: (id) => { if (id) this.deepChain.add(n); else this.deepChain.delete(n); this.hideTurrets(); } }).build();
        return c;
      });
    }
    this.render();
    this.el.addEventListener('click', (e) => {
      if (onChain(e)) return;
      // under the bottom screw (user, 2026-12-06: "click the screw to 'Get to the bottom of that'"): the line alone in its own window
      const po = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-popout]');
      if (po) { e.preventDefault(); popOutPanel(po.dataset.comsPopout!, coms.online); return; }
      if (!this.tape(e) && !this.order(e) && !this.test(e) && !this.rename(e) && !this.pickInput(e)) this.click(e); });
    this.el.addEventListener('contextmenu', (e) => { if (!onChain(e) && !this.order(e)) this.test(e); });
    // TALKBACK from the keyboard: open while Space / Enter is held
    const tbKey = (e: KeyboardEvent, on: boolean) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-key="talkback"][data-ir-mod^="M7886."]');
      if (!b || (e.key !== ' ' && e.key !== 'Enter')) return false;
      e.preventDefault();
      if (!e.repeat && coms.online) { coms.set({ stn: { n: +b.dataset.irMod!.slice(6), talkback: on } }); b.classList.toggle('active', on); }
      return true;
    };
    this.el.addEventListener('keyup', (e) => { tbKey(e, false); });
    this.el.addEventListener('keydown', (e) => { if (tbKey(e, true)) return; if (!onChain(e) && (e.key === 'Enter' || e.key === ' ') && !this.order(e) && !this.pickInput(e)) this.rename(e); });
    this.el.addEventListener('change', (e) => {
      if (onChain(e)) return;
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-coms-rx]');
      if (t) coms.set({ rx: { [t.dataset.comsRx!]: t.value } });
    });
    this.el.addEventListener('dblclick', (e) => {
      if (onChain(e)) return;
      const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
      if (x) coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, db: 0 } });
    });
    this.el.addEventListener('pointerdown', (e) => { if (!onChain(e)) this.drag(e); });
    this.el.addEventListener('wheel', (e) => { if (!onChain(e)) this.wheel(e); }, { passive: false });
    registerApiHover((el) => this.apiOf(el));
    // lazy: a frame loop only while on screen, and it draws only when the TAP said something new (or the rack was drawn again)
    shownFrames(seen, () => {
      this.vanes();
      if (coms.stamp === this.stamp && this.el.firstElementChild === this.drawn) return;
      this.stamp = coms.stamp;
      this.drawn = this.el.firstElementChild;
      this.paint();
    });
    return this;
  }

  private pick(slot: RxSlot, name: string): string {
    const cur = coms.s.rx[slot]?.flow ?? '', lbl = coms.s.rx[slot]?.label ?? '';
    const { attr, opts } = flowOptions('coms', (x) => x.id.startsWith('wbs-coms-'), cur, { title: (x) => `${x.domain} · ${x.channels} ch · ${x.rate / 1000} kHz` });
    const lost = cur && !racks.flows.some((x) => x.id === cur) ? `<option value="${esc(cur)}" selected>${esc(lbl || cur)}</option>` : '';
    return `<select class="ir-rx-pick"${attr} data-coms-rx="${slot}"${slot.startsWith('ifb') ? ' data-dm-rows="2"' : ''} aria-label="${esc(`${name} receives`)}"${coms.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs the INTERCOM"'}><option value="">${coms.online ? `${name} —` : 'no TAP'}</option>${lost}${opts}</select>`;
  }

  private slot(hat: string, mod: string, model: string, does: string, face: string, units = 1): string {
    // without the TAP: drawn in colour all the same, nothing lit (user, 2026-12-04); the receivers say 'no TAP'
    const dim = coms.online ? '' : ' ir-idle';
    // in the Monitoring rack an IFB is a module like the M475As beside it: its program receiver on its face, at the top
    if (this.opts.part === 'ifb') {
      return `<section class="wbs-mod ir-mod coms-mod coms-ifb" data-coms="${mod}" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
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
      <section class="wbs-mod ir-mod coms-mod" data-coms="${mod}" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-panel-grp${dim}">${face}</div>${!PANEL && panelOut(mod) ? `
        <a class="coms-moved" href="${esc(panelUrl(mod, coms.online))}" data-coms-popout="${mod}" title="${esc(`${mod} is out in its own window: bring it forward`)}"><b>MOVED</b><span>${esc(panelUrl(mod, coms.online).replace(/^https?:\/\//, ''))}</span></a>` : ''}
      </section></div>`;
  }

  /** The CUE screen or the RX lamp clicked: the list of inputs, the sound cards first, then every MXL flow; picked, it is set. */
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

  /** A line's top screen clicked: the keyboard to name it. */
  /** A strip's tape clicked: written, coloured or drawn on in place (src/modules/masking-tape.ts). */
  private tape(e: Event): boolean {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.coms-tape[data-mtape]');
    if (!t) return false;
    e.preventDefault();
    e.stopPropagation();
    editTape(t, tapes, () => this.render(), t.closest('.coms-nums4') ? 48 : 24);
    return true;
  }

  private rename(e: Event): boolean {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-name]');
    if (!sc) return false;
    e.preventDefault();
    e.stopPropagation();
    const max = sc.dataset.comsMax ? +sc.dataset.comsMax : PANEL === `M494.${sc.dataset.comsName!.slice(4)}` ? 16 : 10;
    // each kind its own names (LINE n the M494, PNL n the M7880, STN n the M7886); the neighbours of the same kind a
    // Ctrl+← / → (or Ctrl+Enter) away
    const [, kind = 'LINE'] = /^([A-Z]+)\d+$/.exec(sc.dataset.comsName!) ?? [];
    const what: Record<string, string> = { LINE: 'LINE', PNL: 'M7880 PANEL', STN: 'M7886 TURRET' };
    const kb = (d: string): DotKeyboard => ({ title: `${what[kind] ?? kind} ${d.slice(kind.length)}`, value: names[d] ?? '', max,
      // T9 offers the names on the panels first: the lines' names and what they receive
      words: [...Object.values(names), ...Object.values(coms.s.rx).map((r) => r?.label ?? '')].filter(Boolean) as string[], done: (v) => { setName(d, v); this.render(); },
      neighbour: (dir) => { const n = +d.slice(kind.length) + dir; return n >= 1 && n <= LINES.length ? kb(`${kind}${n}`) : null; } });
    openDotKeyboard(kb(sc.dataset.comsName!));
    return true;
  }

  /** An INTERRUPT ORDER screen clicked or right clicked: the list of what it can be; picked, it is set. */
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

  /** A TEST VU's screen clicked: the list of what it can read. */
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

  /** The TEST VUs' vanes, every frame (their own ballistics; at rest without the TAP). */
  private vanes(): void {
    this.el.querySelectorAll<HTMLElement>('[data-ir-vu^="test"]').forEach((v) => {
      const i = +v.dataset.irVu!.slice(4), db = coms.online ? testDbfs(testOn[i]!) + 18 : -30;
      const n = v.querySelector('.ir-vu-needle');
      if (n) moveVane(n, db);
    });
  }

  /** the zone names it was last drawn with (zonesNow) */
  private zonesDrawn: string | null = null;
  private render(): void {
    if (tapeBusy(this.el)) return;
    if (this.dragging) return; // the knob in the hand keeps its element
    if (this.el.querySelector('.mtape-in') === document.activeElement && document.activeElement) return; // a label being written
    this.zonesDrawn = zonesNow();
    const s = coms.s;
    const m451 = this.slot(this.pick('op', 'OPERATOR MIC') + this.pick('prod', 'PRODUCER MIC'), 'M451', 'M451', 'Talkback',
      onPanel(keyify(panelHtml({ id: 'M451' }, M451_PANEL, {
        op_talk: s.op_talk, prod_talk: s.prod_talk, slate: s.slate, threshold_db: s.threshold_db, level_db: s.level_db,
        ...Object.fromEntries(BUSES.map((b) => [`to_${b}`, coms.xp('TALK', b).on])),
        to_ALL: BUSES.every((b) => coms.xp('TALK', b).on),
      })), M451_EXTRA));
    // a line's face: the M7887 in the rack (LINE n; its own model no., not the console's M494: user, 2026-12-10:
    // "those rack mounted ones need a unique name"), or the M7880 (five wide, everything twice the size; PNL n, its own
    // endpoint) alone or in PANELS. Both keep the module id M494.<n> (its address, …/M494.<n>, its POP OUT, its tab);
    // the M7880's keys are M7880.<n> (they work PNL n's crosspoints)
    const lineFace = (n: number, wide: boolean) => {
      const k: Kind = wide ? 'PNL' : 'LINE', d = `${k}${n}`;
      faceW = wide ? WW : W;
      // the M7880 has no RECEIVERS drawer: the inputs are picked at the CUE screen and the RX lamp
      const out = this.slot(wide ? '' : this.pick(`line${n}` as RxSlot, `LINE ${n} RX`) + `<div class="ir-tx" title="transmits ${esc(s.flows[d] ?? '')}">${esc(s.flows[d] ?? '')}</div>`,
        `M494.${n}`, wide ? 'M7880' : 'M7887', wide ? `Panel ${n}` : `Coms Line ${n}`,
        onPanel(keyify(panelHtml({ id: `${wide ? 'M7880' : 'M494'}.${n}` }, (wide ? M494_WIDE : M494_PANELS)[n - 1]!, {
          talk: coms.xp('TALK', d).on, cue: coms.xp('PROGRAM', d).on, party: coms.xp(d, 'PARTY').on,
          talk_db: coms.xp('TALK', d).db, cue_db: coms.xp('PROGRAM', d).db,
          ...Object.fromEntries(LINES.filter((m) => m !== n).flatMap((m) => [[`to_${k}${m}`, coms.xp(d, `${k}${m}`).on], [`from_${k}${m}`, coms.xp(`${k}${m}`, d).on]])),
          talk_all: others(k, n).every((m) => coms.xp(d, m).on), listen_all: others(k, n).every((m) => coms.xp(m, d).on),
        }), (key) => key.startsWith('from_') || key === 'talk' || key === 'listen_all'), wide ? m494WideExtra(n) : m494Extra(n)), wide ? WIDE : 1);
      faceW = W;
      return wide ? out.replace('class="wbs-mod ir-mod coms-mod"', 'class="wbs-mod ir-mod coms-mod coms-wide"') : out;
    };
    const lines = LINES.map((n) => lineFace(n, PANEL === `M494.${n}`));
    // PANELS (user, 2026-12-08: "each of these panels should be on the rack to start", "then a pop out button on the
    // panel"): every M7880 racked, on tabs of their own (the footer's PANELS lists them), each with its POP OUT key
    const panels = PANEL ? [] : LINES.map((n) => {
      const out = lineFace(n, true).replace(/<\/section><\/div>$/, `<button type="button" class="coms-popout coms-popout-face" data-coms-popout="M494.${n}" title="${esc(`M7880 · PANEL ${n} alone in its own window, at its own address (…/M494.${n})`)}">POP OUT</button></section></div>`);
      return n === 1 ? out.replace('data-rack-units="5"', 'data-rack-units="5" data-rack-break="page"') : out;
    });
    const ifbs = IFBS.map((n) => {
      const f = s.ifb[n - 1];
      return this.slot(this.pick(`ifb${n}` as RxSlot, `IFB ${n} PROGRAM`) + this.pick(`ret${n}` as RxSlot, `IFB ${n} RETURN`) + `<div class="ir-tx" title="transmits ${esc(f?.flow ?? '')}">${esc(f?.flow ?? '')}</div>`,
        `IFB${n}`, `IFB ${n}`, 'Headphone Interrupt',
        onPanel(panelHtml({ id: `IFB${n}` }, IFB_PANEL, { depth_db: f?.depth_db ?? -24 }), ifbOrder(n)));
    });
    // the router's own crosspoints (WebRouter .wr-matrix-btn: the same button, lamp and colours in every theme;
    // user, 2026-12-04: "a matrix that matches and includes the router"), the send level under a made one.
    // Every panel its own row and column (user, 2026-12-09: "the intercom matrix should be much larger"): 32 × 41, two
    // modules five wide (a whole rack), the rows split over them, each with every column, the columns grouped
    const groups = DEST_GROUPS.map(([g, ds]) => `<th scope="colgroup" colspan="${ds.length}" class="coms-grp" title="${esc(g)}">${g}</th>`).join('');
    const head = DESTS.map((d) => `<th scope="col" data-dst-head="${d}"${GROUP_START.has(d) ? ' class="coms-g0"' : ''} title="${esc(nice(d) + whatIs(d))}"><span>${esc(nice(d))}</span><i class="coms-bar" data-dst-bar="${d}"></i></th>`).join('');
    const row = (src: string) => `<tr class="${src in ROUTER_NAME ? 'coms-router' : ''}"><th scope="row" data-src-head="${src}" title="${esc(src in ROUTER_NAME ? `the router's ${src} (${s.router?.[src] ?? ''})` : nice(src) + whatIs(src))}"><span>${src in ROUTER_NAME ? `<b>${src}</b> ${ROUTER_NAME[src]}` : esc(nice(src))}</span><i class="coms-bar" data-src-bar="${src}"></i></th>${DESTS.map((dst) => {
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
      'MATRIX', 'MATRIX', 'Talk Crosspoints · Lines · Panels', table(SRC_GROUPS.slice(0, 3), 'the M451, the program, the lines and the panels'), 5);
    // the second half: the turrets and the router; the way back to the panels on it (user, 2026-12-06: "panels button
    // should be on this panel on the right")
    const matrix2 = this.slot('', 'MATRIX2', 'MATRIX', 'Talk Crosspoints · Turrets · Router',
      table(SRC_GROUPS.slice(3), 'the turrets and the router')
      + '<button type="button" class="wbs-key coms-jump-key coms-jump-mini" data-coms-jump="1" title="Back to the Panels">← PANELS</button>', 5);
    // the IFBs: into the Monitoring rack's bay as they are (their element is display: contents)
    // the last panel of the lines jumps to the MATRIX on the next tab, and the MATRIX has one back (user, 2026-12-05:
    // "the last panel on the intercom should be a jump to the matrix and the matrix needs a jump back to the panels")
    const jump = (to: number, model: string, does: string, key: string) => `<div class="ir-slot coms-slot coms-jump" data-rack-units="1">
      <section class="wbs-mod ir-mod coms-mod" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-panel-grp"><button type="button" class="wbs-key coms-jump-key" data-coms-jump="${to}" title="${esc(does)}">${key}</button></div>
      </section></div>`;
    const tests = [0, 1].map((m) => this.slot('', `TVU${m + 1}`, 'VU', 'Test Meters', onPanel(panelHtml({ id: `TVU${m + 1}` }, testPanel(m), {}), testExtra(m))));
    // MICROCOM III: the assignment software's screen, four modules wide (an 80 × 25 screen is 1.6 : 1)
    // (a fifth module where its row has one free: the screen as big as the 3U height allows, rack-ratio.ts)
    const mc3 = `<div class="ir-slot coms-slot coms-mc3" data-rack-units="4" data-rack-grow="5">
      <section class="wbs-mod ir-mod coms-mod" data-coms="MC3" aria-label="MICROCOM III Assignment Software" title="MicroCOM III: the intercom matrix's assignment software (click the screen to type; Alt+1 … Alt+0 = F1 … F10)">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>MICROCOM III</span></div>
        <div class="wbs-mod-does">Assignment Software</div>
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
          mic_on: t.mic, mic_off: !t.mic, talkback: t.talkback, spk_db: t.spk_db, hs_l_db: t.hs_l_db, hs_r_db: t.hs_r_db,
        })), stnExtra(n)), 4);
      faceW = W;
      // the TALLY beside it (M755): its big lamp and FLICK
      const tally = PANEL ? '' : this.slot('', `M755.${n}`, 'M755', `Tally ${n}`, onPanel(keyify(panelHtml({ id: `M755.${n}` }, TALLY_PANEL, { flick: false })), tallyExtra(n)));
      // the stations start a tab of their own, each a rack of its own: the turret, its TALLY, then its mic's chain
      return (this.stnParts[n - 1] = out.replace('data-rack-units="4"', `data-rack-units="4" data-rack-break="${n === 1 ? 'page' : 'rack'}"`)
        .replace('class="wbs-mod ir-mod coms-mod"', 'class="wbs-mod ir-mod coms-mod coms-stn"') + tally);
    });
    // each turret then its chain (its own element, put in after the mount)
    const turrets = stations.flatMap((h, i) => (this.chains[i] ? [h, `<div class="coms-chain" data-coms-chain="${i + 1}"></div>`] : [h]));
    // a lone panel at its own address: only that module
    if (PANEL && this.opts.part !== 'ifb') {
      this.mount([...lines.filter((_, i) => `M494.${LINES[i]}` === PANEL), ...stations.filter((_, i) => `M7886.${LINES[i]}` === PANEL)]);
      return;
    }
    this.mount(this.opts.part === 'ifb' ? ifbs : [m451, ...lines,
      // the MATRIX a rack of its own (two halves, five wide each), its way back on its right half
      jump(2, 'MATRIX', 'To the Talk Crosspoints', 'MATRIX<br>→'), matrix, matrix2, ...tests, mc3, ...turrets, ...panels]);
    // the chains' own elements in their places (a new bay came with empty stand-ins)
    this.el.querySelectorAll<HTMLElement>('.coms-chain').forEach((ph) => { const c = this.chains[+ph.dataset.comsChain! - 1]; if (c && ph !== c) ph.replaceWith(c); });
    this.hideTurrets();
    const glass = this.el.querySelector<HTMLElement>('[data-mc3]');
    if (glass) mountMc3(glass);
    const venue = this.el.querySelector<HTMLSelectElement>('[data-mc3-venue]');
    if (venue && !venue.dataset.wired) {
      venue.dataset.wired = '1';
      venue.addEventListener('change', () => { void setMcrVenue(Number(venue.value)).then((said) => console.info(`[microcom] ${said}`)); });
    }
  }

  /** A turret whose chain shows a module's deep settings makes way for them (they stand in its rack's first place);
   *  the element stays, its tab (data-rack-page) with it, so TURRETS still names that tab. */
  private hideTurrets(): void {
    LINES.forEach((n) => [`M7886.${n}`, `M755.${n}`].forEach((m) => this.el.querySelector(`[data-coms="${m}"]`)?.closest('.ir-slot')?.classList.toggle('coms-deep-hide', this.deepChain.has(n))));
  }

  /** What each module last drew, in order. */
  private parts: string[] = [];
  /**
   * Put the modules up, swapping only the ones that changed (user, 2026-12-05: "every time I click a button on the
   * intercom the intercom matrix pops in and redraws itself"): a whole new bay came in without the rack's
   * .rack-spill (the MATRIX on the next tab) and showed until the rack fitted again. A swapped module keeps its
   * place on its tab; the rack's blank panels stay.
   */
  private mount(parts: string[]): void {
    this.els = null; // paint() looks its lamps and bars up again
    const ifb = this.opts.part === 'ifb';
    const host = ifb ? this.el : this.el.firstElementChild;
    const kids = host ? Array.from(host.children).filter((c) => !c.classList.contains('rack-blank')) : [];
    // a part can be more than one module (a turret and its TALLY): its elements counted, each part swapped whole
    const els = parts.map(pieces);
    if (!host || (!ifb && !host.classList.contains('coms-bay')) || this.parts.length !== parts.length
      || kids.length !== els.reduce((a, e) => a + e.length, 0) || els.some((e, i) => pieces(this.parts[i]!).length !== e.length)) {
      this.el.innerHTML = ifb ? parts.join('') : `<div class="wbs-bay ir-bay coms-bay">${parts.join('')}</div>`;
      this.parts = parts;
      return;
    }
    let at = 0;
    parts.forEach((h, i) => {
      const n = els[i]!.length, from = at;
      at += n;
      if (h === this.parts[i]) return;
      const old = kids.slice(from, from + n);
      const t = document.createElement('template');
      t.innerHTML = h;
      // each in the old one's place in the fitted rack, not a change of the rack (no fit follows)
      Array.from(t.content.children).forEach((nu, k) => swapPiece(old[k]!, nu));
      this.drawn = null; // its lamps painted again
    });
    this.parts = parts;
  }

  private click(e: Event): void {
    if (rxScrewClick(e)) return;
    const j = (e.target as HTMLElement).closest<HTMLElement>('[data-coms-jump]');
    if (j) {
      // the INTERCOM's tab by the address (lower-unit-switcher.ts: #coms, #coms-2; the skin after the /)
      const skin = location.hash.slice(1).split('/')[1];
      const page = +j.dataset.comsJump!;
      // the rack it is in turns its tab, top or bottom (user, 2026-12-06: "in APK mode, matrix and panels toggles should
      // work on the top rack or bottom rack"): the switcher takes it when the view is on a rack of its own
      const ev = new CustomEvent('xtm-view-page', { cancelable: true, detail: { view: 'coms', page: page - 1 } });
      if (!window.dispatchEvent(ev)) return;
      location.hash = `coms${page > 1 ? `-${page}` : ''}${skin ? `/${skin}` : ''}`;
      return;
    }
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    if (x) { coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, on: !coms.xp(x.dataset.src!, x.dataset.dst!).on } }); this.render(); return; }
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
      // TALKBACK is momentary: a pointer holds it (drag()), the keyboard while Space / Enter is down (the keydown below)
    } else if (mod.startsWith('M755.')) {
      // FLICK from the keyboard (a pointer flicks on pointerdown, drag())
      if (key === 'flick' && (e as MouseEvent).detail === 0) flick(t.closest('.coms-mod')?.querySelector<HTMLElement>('.coms-tally') ?? null);
      return;
    } else if (/^(M494|M7880)\./.test(mod)) {
      // the M494's keys on LINE n, the M7880's on PNL n
      const k: Kind = mod.startsWith('M7880.') ? 'PNL' : 'LINE', d = `${k}${mod.split('.')[1]}`;
      if (key === 'talk') coms.set({ xp: { src: 'TALK', dst: d, on: !coms.xp('TALK', d).on } });
      else if (key === 'cue') coms.set({ xp: { src: 'PROGRAM', dst: d, on: !coms.xp('PROGRAM', d).on } });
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

  /** a crosspoint's level, a step of `d` dB */
  private nudge(x: HTMLElement, d: number): void {
    const cur = coms.xp(x.dataset.src!, x.dataset.dst!);
    const db = Math.max(-60, Math.min(10, Math.round((cur.db + d) * 2) / 2));
    coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, db, on: true } });
    x.dataset.db = db ? dB(db) : '';
    x.classList.add('connected');
  }

  private turn(knob: HTMLElement, t: number): void {
    const k = knobOf(knob.dataset.irMod!, knob.dataset.irKey!);
    if (!k) return;
    const v = Math.round(fromT(k.k, Math.max(0, Math.min(1, t))) * 2) / 2;
    if (v === k.get()) return;
    k.set(v);
    knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', `rotate(${(-150 + 300 * toT(k.k, v)).toFixed(1)})`));
    knob.title = `${k.k.label} ${dB(v)} dB`;
  }

  private drag(e: PointerEvent): void {
    // a TALLY's FLICK: the lamp blinks while held (it needs no TAP)
    const fk = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-key="flick"][data-ir-mod^="M755."]');
    if (fk) {
      fk.classList.add('active');
      fk.setPointerCapture(e.pointerId);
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
    const el = x ?? knob;
    if (!el) return;
    const y0 = e.clientY;
    let moved = false;
    const k = knob ? knobOf(knob.dataset.irMod!, knob.dataset.irKey!) : null;
    const start = k ? toT(k.k, k.get()) : coms.xp(x!.dataset.src!, x!.dataset.dst!).db;
    let last = start;
    const move = (m: PointerEvent) => {
      if (!moved && Math.abs(y0 - m.clientY) < 3) return;
      if (!moved) { moved = true; this.dragging = true; el.setPointerCapture(e.pointerId); }
      if (knob) this.turn(knob, start + (y0 - m.clientY) / 160);
      else { const db = start + (y0 - m.clientY) / 4; if (Math.abs(db - last) >= 0.5) { this.nudge(x!, db - coms.xp(x!.dataset.src!, x!.dataset.dst!).db); last = db; } }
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

  private wheel(e: WheelEvent): void {
    if (!coms.online) return;
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    const knob = (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod]');
    if (!x && !knob) return;
    e.preventDefault();
    if (x) { this.nudge(x, e.deltaY < 0 ? 1 : -1); return; }
    const k = knobOf(knob!.dataset.irMod!, knob!.dataset.irKey!);
    if (k) this.turn(knob!, toT(k.k, k.get()) + (e.deltaY < 0 ? 0.03 : -0.03));
  }

  /** Each frame the tab shows: the lamps and the bars. */
  private paint(): void {
    const s = coms.s, on = coms.online;
    const hot = (db: number | undefined) => (db ?? -120) > -50;
    const lamps: Record<string, Record<string, boolean>> = {
      M451: { op: s.op_talk, prod: s.prod_talk, slate: s.slate, gr: s.gr_db > 0.5 },
      ...Object.fromEntries(IFBS.map((n) => [`IFB${n}`, { keyed: !!s.ifb[n - 1]?.keyed, ret: hot(s.ifb[n - 1]?.ret_dbfs) }])),
    };
    for (const n of LINES) {
      for (const [mod, d] of [[`M494.${n}`, `LINE${n}`], [`M7880.${n}`, `PNL${n}`]]) {
        lamps[mod!] = { talk: coms.xp('TALK', d!).on, cue: coms.xp('PROGRAM', d!).on, party: coms.xp(d!, 'PARTY').on, rx: hot(s.src_dbfs[d!]), tx: hot(s.dst_dbfs[d!]) };
      }
      // a turret's RX: its mic heard (open and talking)
      lamps[`M7886.${n}`] = { rx: hot(s.src_dbfs[`STN${n}`]) };
      // its TALLY: green while the mic is on, yellow while TALKBACK is held
      lamps[`M755.${n}`] = { mic: !!s.stn[n - 1]?.mic, tb: !!s.stn[n - 1]?.talkback };
    }
    for (const n of IFBS) for (let j = 0; j < IFB_ORDER; j++) lamps[`IFB${n}`][`open${j}`] = !!s.ifb[n - 1]?.open?.[j];
    const els = this.paintEls();
    // a lamp is written only when it turns on or off (most sit still from poll to poll)
    for (const { e, mod, key } of els.lamps) {
      const lit = on && !!lamps[mod]?.[key];
      if (e.classList.contains('lit') !== lit) e.classList.toggle('lit', lit);
    }
    const bar = (e: HTMLElement, db: number | undefined) => putVar(e, '--h', `${Math.max(0, Math.min(100, (((db ?? -120) + 60) / 60) * 100)).toFixed(0)}%`);
    for (const { e, key } of els.src) bar(e, s.src_dbfs[key]);
    for (const { e, key } of els.dst) bar(e, s.dst_dbfs[key]);
  }

  /** The lamps and bars paint() writes, looked up once per mount (not ten times a second); dropped when a module is swapped. */
  private els: { lamps: { e: HTMLElement; mod: string; key: string }[]; src: { e: HTMLElement; key: string }[]; dst: { e: HTMLElement; key: string }[] } | null = null;
  private paintEls(): NonNullable<ComsView['els']> {
    if (this.els && this.els.lamps.every((l) => l.e.isConnected)) return this.els;
    const lamps: { e: HTMLElement; mod: string; key: string }[] = [];
    // an M7880 (module id M494.<n>, wide) lights by PNL n: its lamps under M7880.<n>
    this.el.querySelectorAll<HTMLElement>('[data-coms]').forEach((m) => {
      const mod = m.classList.contains('coms-wide') ? m.dataset.coms!.replace(/^M494\./, 'M7880.') : m.dataset.coms!;
      m.querySelectorAll<HTMLElement>('[data-ir-lamp]').forEach((e) => lamps.push({ e, mod, key: e.dataset.irLamp! }));
    });
    const bars = (sel: string, k: 'srcBar' | 'dstBar') => Array.from(this.el.querySelectorAll<HTMLElement>(sel), (e) => ({ e, key: e.dataset[k]! }));
    return (this.els = { lamps, src: bars('[data-src-bar]', 'srcBar'), dst: bars('[data-dst-bar]', 'dstBar') });
  }

  /** What a COMS control is on the Audio Tap, for the card a resting pointer opens (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el) || onChain(el)) return null;
    const h = el as HTMLElement;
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
