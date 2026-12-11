/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The COMS rack's engine, run by the Ward-Beck Audio Tap (modules/COMS.WBSps.ca/rust, /api/coms): the M451's mics, the
 * talk buses, the coms lines (M494), panels (M7880) and turrets (M7886), the party bus, the IFBs and every crosspoint
 * between them.
 *
 * Polled ten times a second while the tab shows. A change from here is shown at once and sent; the next poll has the
 * TAP's word on it.
 */

import { ShownTimer } from '../../src/modules/visible-loop';

const DAEMON = 'http://localhost:8467';

/** the coms lines, M494s (user, 2026-12-04: "make it 8 coms lines"); eight of each kind of panel */
export const LINES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/** Every panel its own endpoint (user, 2026-12-09: "the intercom matrix should be much larger", "the announcer turrets
 *  and the panels and the intercoms are all different panels", "8 announce turrets, then 8 panels then 8 module
 *  panels"): LINE n the M494, PNL n the M7880, STN n the M7886, each its own row (its receive) and column (what it
 *  hears). The TAP's COMS.WBSps.ca/rust KINDS. */
export const KINDS = ['LINE', 'PNL', 'STN'] as const;
export type Kind = typeof KINDS[number];
const each = <K extends string>(k: K) => LINES.map((n) => `${k}${n}` as `${K}${typeof LINES[number]}`);
export const SOURCES = ['TALK', 'PROGRAM', ...each('LINE'), ...each('PNL'), ...each('STN'), 'MXL67-1', 'MXL67-2', 'MXL67-3', 'MXL67-4', 'MXL67-5', 'MXL67-6'] as const;
/** the IFBs (user, 2026-12-08: "make 8 IFBs"), each with a RETURN ("Each IFB needs a return") */
export const IFBS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/** … then the eight IFBs and the faders' AUX 1-4 (user, 2026-12-09: "none of those show up on the matrix", "talk to
 *  the AUX busses from the matrix"; the TAP's COMS.WBSps.ca/rust DESTS) */
export const DESTS = ['TB1', 'TB2', 'TB3', 'TB4', ...each('LINE'), ...each('PNL'), ...each('STN'), 'PARTY',
  'IFB1', 'IFB2', 'IFB3', 'IFB4', 'IFB5', 'IFB6', 'IFB7', 'IFB8', 'AUX1', 'AUX2', 'AUX3', 'AUX4',
  // a key per loudspeaker zone (user, 2026-12-10: "each outspeaker M495 needs a key on the intercom"): zone n's talkback
  'ZONE1', 'ZONE2', 'ZONE3', 'ZONE4', 'ZONE5', 'ZONE6', 'ZONE7', 'ZONE8', 'ZONE9', 'ZONE10', 'ZONE11', 'ZONE12', 'ZONE13', 'ZONE14', 'ZONE15', 'ZONE16'] as const;
export type Src = typeof SOURCES[number];
export type Dst = typeof DESTS[number];
type N = typeof LINES[number];
/** the receivers: each panel's own (line<n>, pnl<n>, stn<n>), the lines' and panels' CUE inputs (cue<n>, pnlcue<n>) */
export type RxSlot = 'op' | 'prod' | 'program' | `line${N}` | `pnl${N}` | `stn${N}` | `ifb${typeof IFBS[number]}` | `cue${N}` | `pnlcue${N}` | `ret${typeof IFBS[number]}`;
export const RX_SLOTS: RxSlot[] = ['op', 'prod', 'program', ...LINES.map((n) => `line${n}` as RxSlot), ...LINES.map((n) => `pnl${n}` as RxSlot), ...LINES.map((n) => `stn${n}` as RxSlot),
  ...IFBS.map((n) => `ifb${n}` as RxSlot), ...LINES.map((n) => `cue${n}` as RxSlot), ...LINES.map((n) => `pnlcue${n}` as RxSlot), ...IFBS.map((n) => `ret${n}` as RxSlot)];

export interface Xp { on: boolean; db: number }
/** An IFB: its INTERRUPT ORDER (five inputs, a gate each, the first open one heard), how far the program goes down. */
export interface Ifb { n: number; bus: string; order?: string[]; open?: boolean[]; live?: number | null; depth_db: number; keyed: boolean; flow: string; dbfs: number;
  /** the RETURN: the talent's talkback coming back (receiver ret<n>), its level */
  ret?: string; ret_dbfs?: number }
/** An M7886 announcer turret, STN n: its mic (receiver stn<n>) latched (MIC ON / OFF) or held (TALKBACK), its
 *  listening levels; it hears its own STN n mix on wbs-coms-stn<n> (1 speaker, 2 headset L, 3 headset R), its voice
 *  alone on wbs-coms-mic<n>. */
export interface Stn { n: number; mic: boolean; talkback: boolean; open: boolean; spk_db: number; hs_l_db: number; hs_r_db: number; flow: string; dbfs: number; rx?: string; mic_flow?: string }
export interface Coms {
  rx: Record<RxSlot, { flow: string; label: string }>;
  op_talk: boolean; prod_talk: boolean; slate: boolean;
  threshold_db: number; level_db: number; gr_db: number;
  xp: Record<string, Xp>;
  ifb: Ifb[];
  stn: Stn[];
  /** what an IFB's interrupt can be: the buses, then the matrix's sources */
  ifb_inputs?: string[];
  src_dbfs: Record<string, number>; dst_dbfs: Record<string, number>;
  flows: Record<string, string>;
  /** the router's transmitters on the matrix: MXL67-n → its flow */
  router?: Record<string, string>;
  /** the sound card inputs, as receiver values (hw:<source>) */
  hw_inputs?: { id: string; label: string }[];
  error: string;
}

const blank = (): Coms => ({
  rx: Object.fromEntries(RX_SLOTS.map((k) => [k, { flow: '', label: '' }])) as Coms['rx'],
  op_talk: false, prod_talk: false, slate: false, threshold_db: -20, level_db: 0, gr_db: 0,
  xp: {}, ifb: IFBS.map((n) => { const bus = `TB${(n - 1) % 4 + 1}`; return { n, bus, order: [bus, ...['TB1', 'TB2', 'TB3', 'TB4', 'PARTY'].filter((b) => b !== bus)], open: [false, false, false, false, false], live: null, depth_db: -24, keyed: false, flow: `wbs-coms-ifb${n}`, dbfs: -120 }; }),
  stn: LINES.map((n) => ({ n, mic: true, talkback: false, open: true, spk_db: 0, hs_l_db: 0, hs_r_db: 0, flow: `wbs-coms-stn${n}`, dbfs: -120 })),
  src_dbfs: {}, dst_dbfs: {}, flows: {}, error: '',
});

class ComsClient {
  s: Coms = blank();
  online = false;
  /** counts the TAP's answers (a view draws its lamps and meters again only when this moved) */
  stamp = 0;
  private listeners = new Set<() => void>();
  private shape = '';
  /** ten times a second while any view watching shows (lazy: nothing while none does) */
  private timer = new ShownTimer(100, () => void this.poll());
  private busy = false;

  onChange(cb: () => void): void { this.listeners.add(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Poll while any of the views watching shows (the COMS rack; the IFBs in the Monitoring rack). */
  watch(el: Element): void { this.timer.watch(el); }

  xp(src: string, dst: string): Xp { return this.s.xp[`${src}>${dst}`] ?? { on: false, db: 0 }; }

  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.s = { ...blank(), ...(await (await fetch(`${DAEMON}/api/coms`, { cache: 'no-store' })).json()) };
      this.online = true;
      this.stamp++;
    } catch {
      if (this.online) { this.online = false; this.stamp++; this.shape = ''; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    // redraw when anything but the meters changed
    const { src_dbfs: _a, dst_dbfs: _b, gr_db: _c, ...rest } = this.s;
    const shape = JSON.stringify({ ...rest, ifb: rest.ifb.map((f) => [f.order ?? f.bus, f.depth_db]), stn: rest.stn.map(({ dbfs: _d, ...t }) => t) });
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** Send a change (the body of POST /api/coms); shown at once. Null, or why not. */
  set(body: Record<string, unknown>): string | null {
    if (!this.online) return 'no TAP';
    if (body.xp) {
      const x = body.xp as { src: string; dst: string; on?: boolean; db?: number };
      const k = `${x.src}>${x.dst}`;
      this.s.xp[k] = { ...this.xp(x.src, x.dst), ...(x.on !== undefined ? { on: x.on } : {}), ...(x.db !== undefined ? { db: x.db } : {}) };
    }
    // an IFB's interrupt input, at once on its screen
    const fi = body.ifb as { n: number; slot?: number; input?: string } | undefined;
    if (fi?.slot && fi.input !== undefined) { const f = this.s.ifb[fi.n - 1]; if (f) { f.order = [...(f.order ?? [])]; f.order[fi.slot - 1] = fi.input; this.shape = ''; this.emit(); } }
    // a station's key or level, at once on its face
    const st = body.stn as (Partial<Stn> & { n: number }) | undefined;
    if (st) { const t = this.s.stn[st.n - 1]; if (t) { Object.assign(t, st); t.open = t.mic || t.talkback; } }
    for (const k of ['op_talk', 'prod_talk', 'slate', 'threshold_db', 'level_db'] as const) if (k in body) (this.s as any)[k] = body[k];
    this.stamp++; // shown at once
    void fetch(`${DAEMON}/api/coms`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => { if (r.ok) { this.s = { ...blank(), ...(await r.json()) }; this.stamp++; } })
      .catch(() => {})
      .finally(() => { this.shape = ''; void this.poll(); });
    return null;
  }
}

export const coms = new ComsClient();
