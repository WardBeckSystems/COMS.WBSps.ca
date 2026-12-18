/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The names on the COMS faces: the user's names of the endpoints, the zone names, the router's names, the groups of
 * the matrix, and the text helpers.
 *
 * Why a separate file: the naming of the endpoints is one job, apart from the drawing. index.ts and test-points.ts
 * use it.
 */

import { DESTS, KINDS, LINES, SOURCES, type Kind } from './coms';

/** Escapes a value for HTML. Why: names that a user types go into the markup. */
export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** The buses: the four talk buses and the party bus. Why: the IFB and TEST VU lists group them. */
export const BUSES = ['TB1', 'TB2', 'TB3', 'TB4', 'PARTY'];
/**
 * The local storage key of the names of the lines (user, 2026-12-04: "name the channels of the intercom … the matrix
 * points"). The user types a name on the M494's top screen (dot-keyboard.ts). The name shows on that screen, the
 * strips of the keys, the IFB lists and the matrix. With no name: LINE n.
 *
 * Why: the names stay in this browser.
 */
const NAMES_KEY = 'xtm.coms.names';
/** The names that the user gave, by endpoint. Why: each face shows them. */
export const names: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(NAMES_KEY) ?? '{}') ?? {}; } catch { return {}; } })();
/** Sets or clears (empty) the name of an endpoint and keeps it in this browser. Why: the name screens. */
export const setName = (d: string, v: string) => {
  if (v) names[d] = v; else delete names[d];
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(names)); } catch { /* Private window: only for this visit. */ }
};
/**
 * Gives the name to show for an endpoint: the user's name, else the zone's name, else "LINE 3". Why: each face and
 * list.
 */
export const nice = (d: string) => names[d] ?? zoneName(d) ?? d.replace(/^(TB|LINE|PNL|STN|IFB|AUX|ZONE)(\d+)$/, '$1 $2');
/** Gives the zone names of the place, as loudspeakers.ts keeps them. Why: the view draws again when they change. */
export const zonesNow = (): string | null => { try { return localStorage.getItem('xtm.coms.zones'); } catch { return null; } };
/**
 * Gives the name of a ZONE key: the name of its M495 (the zone of the place: MAINS, PRESS …), from xtm.coms.zones
 * (loudspeakers.ts). Why: a key shows its zone.
 */
const zoneName = (d: string): string | undefined => {
  const m = /^ZONE(\d+)$/.exec(d);
  if (!m) return undefined;
  try { return (JSON.parse(localStorage.getItem('xtm.coms.zones') || '[]') as string[])[+m[1]! - 1]; } catch { return undefined; }
};
/** The module of each kind of panel. Why: the title of a destination tells its module. */
const KIND_MODEL: Record<string, string> = { LINE: 'M7887 line', PNL: 'M7880 panel', STN: 'M7886 turret' };
/** Gives the kind and number of a panel endpoint (LINE n, PNL n, STN n), else null. Why: titles and test names. */
export const kindOf = (d: string): [Kind, number] | null => { const m = /^(LINE|PNL|STN)(\d)$/.exec(d); return m ? [m[1] as Kind, +m[2]!] : null; };
/**
 * Gives what a destination is, for its title: the module of a panel, the faders' AUX bus, the IFB or the zone. Why:
 * the matrix's titles.
 */
export const whatIs = (d: string) => (kindOf(d) ? ` · ${KIND_MODEL[kindOf(d)![0]]} ${kindOf(d)![1]}` : /^AUX\d$/.test(d) ? ' · the faders\' AUX bus (before its M479)' : /^IFB\d$/.test(d) ? ' · straight into the IFB (its program ducks)' : /^ZONE\d+$/.test(d) ? ' · talk to this loudspeaker zone (its M495: the programme dips)' : '');
/**
 * The names of the router's transmitters on the matrix (the router's names, WebRouter SHORT_OUT). Why: the matrix and
 * the lists show them.
 */
export const ROUTER_NAME: Record<string, string> = { 'MXL67-1': 'Repeater', 'MXL67-2': '1 kHz', 'MXL67-3': '400 Hz', 'MXL67-4': 'Bit Spitter', 'MXL67-5': 'Network', 'MXL67-6': 'MoIP',
  // the console's AUX buses, pre-routed to the announcers (A n → STN n)
  A1: 'AUX 1', A2: 'AUX 2', A3: 'AUX 3', A4: 'AUX 4', A5: 'AUX 5', A6: 'AUX 6', A7: 'AUX 7', A8: 'AUX 8' };
/** Gives the number to show for a router source: its key MXL67-n is the X67-n. Why: the key is stored, the number is new. */
export const routerNo = (key: string): string => key.replace(/^MXL67-/, 'X67-');
/**
 * The rows of the MATRIX in sections: the M451's two, then each kind of panel, then the router. The rows go over the
 * two halves of the matrix after the panels.
 *
 * Why: the user asked for this order (user, 2026-12-09: "8 announce turrets, then 8 panels then 8 module panels").
 */
export const SRC_GROUPS: [string, string[]][] = [['', ['TALK', 'PROGRAM']],
  ...KINDS.map((k): [string, string[]] => [{ LINE: 'LINES · M7887', PNL: 'PANELS · M7880', STN: 'TURRETS · M7886' }[k], LINES.map((n) => `${k}${n}`)]),
  ['ROUTER', SOURCES.filter((x) => x.startsWith('MXL67'))]];
/** The columns of the MATRIX, in groups under a header row. Why: 57 columns must be easy to read. */
export const DEST_GROUPS: [string, string[]][] = [['TB', DESTS.filter((d) => d.startsWith('TB'))],
  ...KINDS.map((k): [string, string[]] => [{ LINE: 'LINES', PNL: 'PANELS', STN: 'TURRETS' }[k], LINES.map((n) => `${k}${n}`)]),
  ['PTY', ['PARTY']], ['IFB', DESTS.filter((d) => d.startsWith('IFB'))], ['AUX', DESTS.filter((d) => d.startsWith('AUX'))],
  ['ZONE', DESTS.filter((d) => d.startsWith('ZONE'))]];
/** The first column of each group. Why: it has a rule on its left. */
export const GROUP_START = new Set(DEST_GROUPS.map(([, ds]) => ds[0]!));
/**
 * Gives a level as text: −∞ at −60 dB and below, else a sign and the value. Why: the send levels on the matrix and
 * the knobs.
 */
export const dB = (v: number) => (v <= -59.9 ? '−∞' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(Math.abs(v) < 10 && v % 1 ? 1 : 0)}`);
