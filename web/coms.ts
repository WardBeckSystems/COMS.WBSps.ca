/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the COMS engine: the names of the matrix (the same as the Tap's COMS.WBSps.ca/rust), the state from
 * GET /api/coms, and the changes sent with POST.
 *
 * Why a separate file: the talk with the Tap is one job, apart from the drawing. index.ts, names.ts and
 * test-points.ts use it.
 *
 * The client polls ten times a second while a view of it shows. A change from here shows at once and goes to the
 * Tap; the next poll gives the Tap's value.
 */

import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** The address of the Tap. Why: the COMS engine runs in the Tap. */
const DAEMON = tapBase();

/** The numbers of the panels of each kind: eight (user, 2026-12-04: "make it 8 coms lines"). Why: the Tap's LINES. */
export const LINES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/**
 * The three kinds of panel: LINE n (the M494), PNL n (the M7880), STN n (the M7886).
 *
 * Why: each panel is its own endpoint, with its own row (its receive) and column (what it hears) (user, 2026-12-09:
 * "the intercom matrix should be much larger", "the announcer turrets and the panels and the intercoms are all
 * different panels", "8 announce turrets, then 8 panels then 8 module panels"). The Tap's COMS.WBSps.ca/rust KINDS.
 */
export const KINDS = ['LINE', 'PNL', 'STN'] as const;
/** One kind of panel. Why: the faces and the lists take a kind. */
export type Kind = typeof KINDS[number];
/** Gives the eight endpoint names of one kind (LINE1 … LINE8). Why: SOURCES and DESTS list each kind. */
const each = <K extends string>(k: K) => LINES.map((n) => `${k}${n}` as `${K}${typeof LINES[number]}`);
/** The sources of the matrix (the rows), in the Tap's order. Why: the matrix and the lists show them. */
export const SOURCES = ['TALK', 'PROGRAM', ...each('LINE'), ...each('PNL'), ...each('STN'), 'MXL67-1', 'MXL67-2', 'MXL67-3', 'MXL67-4', 'MXL67-5', 'MXL67-6'] as const;
/**
 * The numbers of the IFBs (user, 2026-12-08: "make 8 IFBs"), each with a RETURN ("Each IFB needs a return"). Why:
 * the Tap's IFBS.
 */
export const IFBS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/**
 * The destinations of the matrix (the columns): the talk buses, each panel, PARTY, the eight IFBs, the faders' AUX
 * 1-4 and ZONE 1-16.
 *
 * Why: the user asked for the IFBs and the AUX on the matrix (user, 2026-12-09: "none of those show up on the
 * matrix", "talk to the AUX busses from the matrix"). The Tap's COMS.WBSps.ca/rust DESTS.
 */
export const DESTS = ['TB1', 'TB2', 'TB3', 'TB4', ...each('LINE'), ...each('PNL'), ...each('STN'), 'PARTY',
  'IFB1', 'IFB2', 'IFB3', 'IFB4', 'IFB5', 'IFB6', 'IFB7', 'IFB8', 'AUX1', 'AUX2', 'AUX3', 'AUX4',
  // A key for each loudspeaker zone (user, 2026-12-10: "each outspeaker M495 needs a key on the intercom"): the
  // talkback of zone n.
  'ZONE1', 'ZONE2', 'ZONE3', 'ZONE4', 'ZONE5', 'ZONE6', 'ZONE7', 'ZONE8', 'ZONE9', 'ZONE10', 'ZONE11', 'ZONE12', 'ZONE13', 'ZONE14', 'ZONE15', 'ZONE16'] as const;
/** One source of the matrix. Why: typed crosspoints. */
export type Src = typeof SOURCES[number];
/** One destination of the matrix. Why: typed crosspoints. */
export type Dst = typeof DESTS[number];
/** One panel number. Why: the receiver slot names. */
type N = typeof LINES[number];
/**
 * A receiver slot: the M451's mics, the program, each panel's own receive (line<n>, pnl<n>, stn<n>), the IFB
 * programs, the CUE inputs (cue<n>, pnlcue<n>) and the IFB returns (ret<n>). Why: the Tap's RX.
 */
export type RxSlot = 'op' | 'prod' | 'program' | `line${N}` | `pnl${N}` | `stn${N}` | `ifb${typeof IFBS[number]}` | `cue${N}` | `pnlcue${N}` | `ret${typeof IFBS[number]}`;
/** Each receiver slot, in the Tap's order. Why: the blank state has one entry for each. */
export const RX_SLOTS: RxSlot[] = ['op', 'prod', 'program', ...LINES.map((n) => `line${n}` as RxSlot), ...LINES.map((n) => `pnl${n}` as RxSlot), ...LINES.map((n) => `stn${n}` as RxSlot),
  ...IFBS.map((n) => `ifb${n}` as RxSlot), ...LINES.map((n) => `cue${n}` as RxSlot), ...LINES.map((n) => `pnlcue${n}` as RxSlot), ...IFBS.map((n) => `ret${n}` as RxSlot)];

/** One crosspoint: on, and its send level in dB. Why: the Tap's Xp. */
export interface Xp { on: boolean; db: number }
/**
 * An IFB: its INTERRUPT ORDER (five inputs, each a gate; the first open one is heard) and how far the program goes
 * down. Why: the IFB face.
 */
export interface Ifb { n: number; bus: string; order?: string[]; open?: boolean[]; live?: number | null; depth_db: number; keyed: boolean; flow: string; dbfs: number;
  /** The RETURN: the talkback of the talent (receiver ret<n>), and its level. */
  ret?: string; ret_dbfs?: number }
/**
 * An M7886 announcer turret, STN n: its mic (receiver stn<n>) latched (MIC ON / OFF) or held (TALKBACK), and its
 * listening levels. It hears its own STN n mix on wbs-coms-stn<n> (1 speaker, 2 headset L, 3 headset R). Its voice
 * alone is on wbs-coms-mic<n>.
 *
 * Why: the turret face.
 */
export interface Stn { n: number; mic: boolean; talkback: boolean; open: boolean; spk_db: number; hs_l_db: number; hs_r_db: number; dim_db?: number; dimmed?: boolean; flow: string; dbfs: number; rx?: string; mic_flow?: string }
/** The whole GET /api/coms reply. Why: each face draws from it. */
export interface Coms {
  rx: Record<RxSlot, { flow: string; label: string }>;
  op_talk: boolean; prod_talk: boolean; slate: boolean;
  threshold_db: number; level_db: number; gr_db: number;
  xp: Record<string, Xp>;
  ifb: Ifb[];
  stn: Stn[];
  /** The inputs that an IFB's interrupt can take: the buses, then the matrix's sources. */
  ifb_inputs?: string[];
  src_dbfs: Record<string, number>; dst_dbfs: Record<string, number>;
  flows: Record<string, string>;
  /** The router's transmitters on the matrix: MXL67-n → its flow. */
  router?: Record<string, string>;
  /** The sound card inputs, as receiver values (hw:<source>). */
  hw_inputs?: { id: string; label: string }[];
  error: string;
}

/**
 * Gives the state without a Tap: all off, the Tap's defaults. Why: the faces draw before the first reply and when
 * the Tap is not there.
 */
const blank = (): Coms => ({
  rx: Object.fromEntries(RX_SLOTS.map((k) => [k, { flow: '', label: '' }])) as Coms['rx'],
  op_talk: false, prod_talk: false, slate: false, threshold_db: -20, level_db: 0, gr_db: 0,
  xp: {}, ifb: IFBS.map((n) => { const bus = `TB${(n - 1) % 4 + 1}`; return { n, bus, order: [bus, ...['TB1', 'TB2', 'TB3', 'TB4', 'PARTY'].filter((b) => b !== bus)], open: [false, false, false, false, false], live: null, depth_db: -24, keyed: false, flow: `wbs-coms-ifb${n}`, dbfs: -120 }; }),
  stn: LINES.map((n) => ({ n, mic: true, talkback: false, open: true, spk_db: 0, hs_l_db: 0, hs_r_db: 0, flow: `wbs-coms-stn${n}`, dbfs: -120 })),
  src_dbfs: {}, dst_dbfs: {}, flows: {}, error: '',
});

/** The client of /api/coms: it polls, keeps the state, and sends changes. Why: all COMS faces share one client. */
class ComsClient {
  /** The last state. Why: the faces read it. */
  s: Coms = blank();
  /** True while the Tap replies. Why: the faces say 'no TAP' when it does not. */
  online = false;
  /** Counts the Tap's replies. Why: a view draws its lamps and meters again only when this changes. */
  stamp = 0;
  /**
   * The listeners to a change of shape. Why: a view builds again only when something other than the meters changed.
   */
  private listeners = new Set<() => void>();
  /** The last state without the meters, as JSON. Why: it tells a change of shape from a change of meters. */
  private shape = '';
  /** Polls ten times a second while a view that watches shows. Why: lazy; no poll while none shows. */
  private timer = new ShownTimer(100, () => void this.poll());
  /** True while a poll waits for its reply. Why: only one poll at a time. */
  private busy = false;

  /** Adds a listener to a change of shape. Why: the views build again on it. */
  onChange(cb: () => void): void { this.listeners.add(cb); }
  /** Calls each listener. Why: after a change of shape. */
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Polls while a view that watches shows (the COMS rack, the IFBs in the Monitoring rack). Why: lazy polls. */
  watch(el: Element): void { this.timer.watch(el); }

  /** Gives a crosspoint (off at 0 dB when not set). Why: most crosspoints are not in the reply. */
  xp(src: string, dst: string): Xp { return this.s.xp[`${src}>${dst}`] ?? { on: false, db: 0 }; }

  /**
   * Gets the state from the Tap. It tells the listeners when something other than the meters changed. Why: the faces
   * follow the Tap.
   */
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
    // Draw again when something other than the meters changed.
    const { src_dbfs: _a, dst_dbfs: _b, gr_db: _c, ...rest } = this.s;
    const shape = JSON.stringify({ ...rest, ifb: rest.ifb.map((f) => [f.order ?? f.bus, f.depth_db]), stn: rest.stn.map(({ dbfs: _d, ...t }) => t) });
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /**
   * Sends a change (the body of POST /api/coms) and shows it at once. Gives null, or the reason when it cannot. Why:
   * the keys must answer at once.
   */
  set(body: Record<string, unknown>): string | null {
    if (!this.online) return 'no TAP';
    if (body.xp) {
      const x = body.xp as { src: string; dst: string; on?: boolean; db?: number };
      const k = `${x.src}>${x.dst}`;
      this.s.xp[k] = { ...this.xp(x.src, x.dst), ...(x.on !== undefined ? { on: x.on } : {}), ...(x.db !== undefined ? { db: x.db } : {}) };
    }
    // Show an IFB's interrupt input on its screen at once.
    const fi = body.ifb as { n: number; slot?: number; input?: string } | undefined;
    if (fi?.slot && fi.input !== undefined) { const f = this.s.ifb[fi.n - 1]; if (f) { f.order = [...(f.order ?? [])]; f.order[fi.slot - 1] = fi.input; this.shape = ''; this.emit(); } }
    // Show a turret's key or level on its face at once.
    const st = body.stn as (Partial<Stn> & { n: number }) | undefined;
    if (st) { const t = this.s.stn[st.n - 1]; if (t) { Object.assign(t, st); t.open = t.mic || t.talkback; } }
    for (const k of ['op_talk', 'prod_talk', 'slate', 'threshold_db', 'level_db'] as const) if (k in body) (this.s as any)[k] = body[k];
    this.stamp++; // Show it at once.
    void fetch(`${DAEMON}/api/coms`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => { if (r.ok) { this.s = { ...blank(), ...(await r.json()) }; this.stamp++; } })
      .catch(() => {})
      .finally(() => { this.shape = ''; void this.poll(); });
    return null;
  }

  /**
   * Sends the tapes of the turrets' flows to the Tap's transmitters: POST /api/aes67 {tapes: {flow: {text, col}}}.
   *
   * Why: the SDP of each stream carries its tape (a=x-wbs-tape), colour and all (user, 2026-12-12).
   */
  tapes(t: Record<string, { text: string; col: string }>): void {
    void fetch(`${DAEMON}/api/aes67`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tapes: t }) }).catch(() => {});
  }
}

/** The one client of the COMS engine. Why: all COMS faces share it. */
export const coms = new ComsClient();
