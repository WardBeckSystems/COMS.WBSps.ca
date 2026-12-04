/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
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
 *   IFB ×2         (in the Monitoring rack) the headphone interrupt: a program receiver, the bus that interrupts it, how far it goes DOWN.
 *   MATRIX         two modules wide, the 32ME's kind of screen: every source × destination, lit when on, its send
 *                  level in it (click: on / off; wheel or drag: level; double-click: 0 dB). PROGRAM's receiver under it.
 *
 * The TAP does the audio (apps/inserts coms.rs → /api/coms); the talk buses, line transmits, the party bus and the
 * IFBs are MXL flows (wbs-coms-tb1 …), there for the router and every receiver. Without the TAP the modules are
 * drawn in colour, nothing lit, and the receivers say 'no TAP'.
 */

import { installKnobDefs, panelHtml, toT, fromT, type Panel, type PanelKnob, type PanelItem } from '../../src/modules/insert-rack';
import { racks } from '../../src/audio/engine/racks';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import { coms, SOURCES, DESTS, LINES, type RxSlot } from './coms';

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const BUSES = ['TB1', 'TB2', 'TB3', 'TB4', 'PARTY'];
const nice = (d: string) => d.replace(/^TB(\d)$/, 'TB $1').replace(/^LINE(\d)$/, 'LINE $1');
/** the router's transmitters on the matrix, by the names the router gives them (WebRouter SHORT_OUT) */
const ROUTER_NAME: Record<string, string> = { 'MXL67-1': 'Repeater', 'MXL67-2': '1 kHz', 'MXL67-3': '400 Hz', 'MXL67-4': 'Bit Spitter', 'MXL67-5': 'Network', 'MXL67-6': 'MoIP' };
const dB = (v: number) => (v <= -59.9 ? '−∞' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(Math.abs(v) < 10 && v % 1 ? 1 : 0)}`);

/** A key, its legend and its lamp, across the panel (the POD16's rows). */
const keyRow = (key: string, label: string, y: number, colour: 'red' | 'white' | 'black', lamp: string, value?: number, led: 'red' | 'amber' | 'green' = 'green'): PanelItem[] => [
  { kind: 'push', key, label, at: [9, y], d: 8, colour, value },
  { kind: 'text', at: [22, y], s: label, size: 2.3 },
  { kind: 'led', label, at: [34, y], colour: led, meter: lamp },
];
const knob = (key: string, label: string, y: number, min: number, max: number, scale: [number, string][], unit = 'dB'): PanelKnob => ({
  kind: 'knob', key, label, at: [20.3, y], d: 10, min, max, step: 0.5, unit, scale, fmt: (v) => `${dB(v)} dB`,
});

const THRESHOLD = knob('threshold_db', 'THRESHOLD', 88, -40, 0, [[-40, '−40'], [-20, '−20'], [0, '0']]);
const LEVEL = knob('level_db', 'LEVEL', 64, -20, 10, [[-20, '−20'], [0, '0'], [10, '+10']]);
const M451_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...keyRow('op_talk', 'OPERATOR', 120, 'white', 'op'),
    ...keyRow('prod_talk', 'PRODUCER', 109, 'white', 'prod'),
    THRESHOLD, { kind: 'text', at: [20.3, 78.5], s: 'THRESHOLD', size: 2.2 },
    { kind: 'led', label: 'compressing', at: [35, 94], colour: 'amber', meter: 'gr' },
    LEVEL, { kind: 'text', at: [20.3, 54.5], s: 'LEVEL', size: 2.2 },
    ...keyRow('slate', 'SLATE', 46, 'red', 'slate', undefined, 'amber'),
    // the routing keys: each a crosspoint of the talk; ALL: every bus at once
    ...(['TB1', 'TB2', 'TB3', 'TB4', 'PARTY', 'ALL'] as const).flatMap((k, i): PanelItem[] => {
      const x = i % 2 ? 30.6 : 10, y = 35 - Math.floor(i / 2) * 11;
      return [{ kind: 'push', key: `to_${k}`, label: `TALK to ${k}`, at: [x, y], d: 7, colour: k === 'ALL' ? 'red' : 'black' },
        { kind: 'text', at: [x, y - 5.6], s: nice(k), size: 2 }];
    }),
  ],
};

/** A coms line (the M494): TALK, CUE, PARTY, the two send levels, RX and TX lamps. */
const lineKnob = (key: string, label: string, y: number) => knob(key, label, y, -60, 10, [[-60, '−∞'], [-20, '−20'], [0, '0'], [10, '+10']]);
const M494_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    ...keyRow('talk', 'TALK', 120, 'red', 'talk', undefined, 'red'),
    ...keyRow('cue', 'CUE', 109, 'white', 'cue'),
    ...keyRow('party', 'PARTY', 98, 'black', 'party', undefined, 'amber'),
    lineKnob('talk_db', 'TALK LEVEL', 78), { kind: 'text', at: [20.3, 68.5], s: 'TALK LEVEL', size: 2.1 },
    lineKnob('cue_db', 'CUE LEVEL', 52), { kind: 'text', at: [20.3, 42.5], s: 'CUE LEVEL', size: 2.1 },
    { kind: 'led', label: 'receiving', at: [10, 26], colour: 'green', meter: 'rx' }, { kind: 'text', at: [10, 20], s: 'RX', size: 2.1 },
    { kind: 'led', label: 'transmitting', at: [30.6, 26], colour: 'red', meter: 'tx' }, { kind: 'text', at: [30.6, 20], s: 'TX', size: 2.1 },
  ],
};

/** The headphone interrupt: which bus interrupts, how far the program goes down, the INTERRUPT lamp. */
const DEPTH = knob('depth_db', 'DOWN', 48, -40, 0, [[-40, '−40'], [-24, '−24'], [-12, '−12'], [0, '0']]);
const IFB_PANEL: Panel = {
  w: 40.64, top: 128, bottom: 4,
  items: [
    { kind: 'text', at: [20.3, 124], s: 'INTERRUPT FROM', size: 2 },
    ...BUSES.flatMap((b, i) => keyRow('bus', nice(b), 115 - i * 10, 'black', `bus${i}`, i)),
    DEPTH, { kind: 'text', at: [20.3, 38.5], s: 'PROGRAM DOWN', size: 2.1 },
    { kind: 'led', label: 'interrupting', at: [20.3, 22], colour: 'amber', meter: 'keyed' }, { kind: 'text', at: [20.3, 16], s: 'INTERRUPT', size: 2.1 },
  ],
};

const IFBS = [1, 2];

/** A knob's value and what turning it sends, by module and key. */
function knobOf(mod: string, key: string): { k: PanelKnob; get: () => number; set: (v: number) => void } | null {
  const s = coms.s;
  if (mod === 'M451' && key === 'threshold_db') return { k: THRESHOLD, get: () => s.threshold_db, set: (v) => coms.set({ threshold_db: v }) };
  if (mod === 'M451' && key === 'level_db') return { k: LEVEL, get: () => s.level_db, set: (v) => coms.set({ level_db: v }) };
  const line = /^M494\.(\d)$/.exec(mod);
  if (line) {
    const dst = `LINE${line[1]}`, src = key === 'talk_db' ? 'TALK' : 'PROGRAM';
    return { k: lineKnob(key, key === 'talk_db' ? 'TALK LEVEL' : 'CUE LEVEL', 0), get: () => coms.xp(src, dst).db, set: (v) => coms.set({ xp: { src, dst, db: v } }) };
  }
  const ifb = /^IFB(\d)$/.exec(mod);
  if (ifb && key === 'depth_db') { const n = +ifb[1]; return { k: DEPTH, get: () => s.ifb[n - 1]?.depth_db ?? -24, set: (v) => coms.set({ ifb: { n, depth_db: v } }) }; }
  return null;
}

/** Which modules a view draws: the COMS rack (M451, lines, MATRIX), or the two IFBs (the Monitoring rack's). */
export interface ComsViewOptions { part?: 'coms' | 'ifb' }

export class ComsView {
  private dragging = false;
  constructor(private el: HTMLElement, private opts: ComsViewOptions = {}) {}

  build(): this {
    installKnobDefs();
    // (the IFBs' element is display: contents, never an offsetParent: its rack's bay is asked)
    const shown = () => (this.opts.part === 'ifb' ? this.el.parentElement : this.el)?.offsetParent != null;
    coms.onChange(() => this.render());
    coms.watch(shown);
    racks.onChange(() => this.render()); // the flows the receivers offer
    racks.watch(shown);
    this.render();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('change', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLSelectElement>('select[data-coms-rx]');
      if (t) coms.set({ rx: { [t.dataset.comsRx!]: t.value } });
    });
    this.el.addEventListener('dblclick', (e) => {
      const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
      if (x) coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, db: 0 } });
    });
    this.el.addEventListener('pointerdown', (e) => this.drag(e));
    this.el.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    registerApiHover((el) => this.apiOf(el));
    const tick = () => { requestAnimationFrame(tick); if (shown()) this.paint(); };
    tick();
    return this;
  }

  private pick(slot: RxSlot, name: string): string {
    const cur = coms.s.rx[slot]?.flow ?? '', lbl = coms.s.rx[slot]?.label ?? '';
    const opts = racks.flows.filter((x) => !x.id.startsWith('wbs-coms-'))
      .map((x) => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''} title="${esc(`${x.domain} · ${x.channels} ch · ${x.rate / 1000} kHz`)}">${esc(x.label)} (${x.channels})</option>`).join('');
    const lost = cur && !racks.flows.some((x) => x.id === cur) ? `<option value="${esc(cur)}" selected>${esc(lbl || cur)}</option>` : '';
    return `<select class="ir-rx-pick" data-coms-rx="${slot}" aria-label="${esc(`${name} receives`)}"${coms.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs COMS"'}><option value="">${coms.online ? `${name} —` : 'no TAP'}</option>${lost}${opts}</select>`;
  }

  private slot(hat: string, mod: string, model: string, does: string, face: string, units = 1): string {
    // without the TAP: drawn in colour all the same, nothing lit (user, 2026-12-04); the receivers say 'no TAP'
    const dim = coms.online ? '' : ' ir-idle';
    // in the Monitoring rack an IFB is a module like the M475As beside it: its program receiver on its face, at the top
    if (this.opts.part === 'ifb') {
      return `<section class="wbs-mod ir-mod coms-mod coms-ifb" data-coms="${mod}" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-rx coms-rx" data-title="PROGRAM">${hat}</div>
        <div class="wbs-mod-grp ir-panel-grp${dim}">${face}</div>
      </section>`;
    }
    return `<div class="ir-slot coms-slot" data-rack-units="${units}">
      <div class="wbs-mod-grp ir-rx coms-rx" data-title="RECEIVERS">${hat}</div>
      <section class="wbs-mod ir-mod coms-mod" data-coms="${mod}" aria-label="${esc(`${model} ${does}`)}" title="${esc(does)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${esc(model)}</span></div>
        <div class="wbs-mod-does">${esc(does)}</div>
        <div class="wbs-mod-grp ir-panel-grp${dim}">${face}</div>
      </section></div>`;
  }

  private render(): void {
    if (this.dragging) return; // the knob in the hand keeps its element
    const s = coms.s;
    const m451 = this.slot(this.pick('op', 'OPERATOR MIC') + this.pick('prod', 'PRODUCER MIC'), 'M451', 'M451', 'Talkback',
      panelHtml({ id: 'M451' }, M451_PANEL, {
        op_talk: s.op_talk, prod_talk: s.prod_talk, slate: s.slate, threshold_db: s.threshold_db, level_db: s.level_db,
        ...Object.fromEntries(BUSES.map((b) => [`to_${b}`, coms.xp('TALK', b).on])),
        to_ALL: BUSES.every((b) => coms.xp('TALK', b).on),
      }));
    const lines = LINES.map((n) => {
      const d = `LINE${n}`;
      return this.slot(this.pick(`line${n}` as RxSlot, `LINE ${n} RX`) + `<div class="ir-tx" title="transmits ${esc(s.flows[d] ?? '')}">${esc(s.flows[d] ?? '')}</div>`,
        `M494.${n}`, 'M494', `Coms Line ${n}`,
        panelHtml({ id: `M494.${n}` }, M494_PANEL, {
          talk: coms.xp('TALK', d).on, cue: coms.xp('PROGRAM', d).on, party: coms.xp(d, 'PARTY').on,
          talk_db: coms.xp('TALK', d).db, cue_db: coms.xp('PROGRAM', d).db,
        }));
    }).join('');
    const ifbs = IFBS.map((n) => {
      const f = s.ifb[n - 1];
      return this.slot(this.pick(`ifb${n}` as RxSlot, `IFB ${n} PROGRAM`) + `<div class="ir-tx" title="transmits ${esc(f?.flow ?? '')}">${esc(f?.flow ?? '')}</div>`,
        `IFB${n}`, `IFB ${n}`, 'Headphone Interrupt',
        panelHtml({ id: `IFB${n}` }, IFB_PANEL, { bus: Math.max(0, BUSES.indexOf(f?.bus ?? 'TB1')), depth_db: f?.depth_db ?? -24 }));
    }).join('');
    // the router's own crosspoints (WebRouter .wr-matrix-btn: the same button, lamp and colours in every theme;
    // user, 2026-12-04: "a matrix that matches and includes the router"), the send level under a made one
    const head = DESTS.map((d) => `<th scope="col" data-dst-head="${d}"><span>${nice(d)}</span><i class="coms-bar" data-dst-bar="${d}"></i></th>`).join('');
    const row = (src: string) => `<tr class="${src in ROUTER_NAME ? 'coms-router' : ''}"><th scope="row" data-src-head="${src}" title="${esc(src in ROUTER_NAME ? `the router's ${src} (${s.router?.[src] ?? ''})` : nice(src))}"><span>${src in ROUTER_NAME ? `<b>${src}</b> ${ROUTER_NAME[src]}` : nice(src)}</span><i class="coms-bar" data-src-bar="${src}"></i></th>${DESTS.map((dst) => {
      if (src === dst) return '<td class="wr-td-crosspoint coms-xp-none"></td>';
      const x = coms.xp(src, dst);
      const name = (v: string) => ROUTER_NAME[v] ?? nice(v);
      return `<td class="wr-td-crosspoint"><button type="button" class="wr-matrix-btn coms-xp${x.on ? ' connected' : ''}" data-xp data-src="${src}" data-dst="${dst}" aria-pressed="${x.on}" aria-label="${esc(`${name(src)} to ${nice(dst)}`)}" title="${esc(`${name(src)} → ${nice(dst)} · ${dB(x.db)} dB`)}"><span class="wr-matrix-led"></span><span class="coms-db">${x.on && x.db ? dB(x.db) : ''}</span></button></td>`;
    }).join('')}</tr>`;
    const rows = SOURCES.filter((x) => !(x in ROUTER_NAME)).map(row).join('')
      + `<tr class="coms-sect"><th colspan="${DESTS.length + 1}">ROUTER</th></tr>` + SOURCES.filter((x) => x in ROUTER_NAME).map(row).join('');
    const matrix = this.slot(this.pick('program', 'PROGRAM (CUE)') + `<div class="ir-tx${s.error ? ' ir-tx-err' : ''}" title="${esc(s.error)}">${esc(s.error)}</div>`,
      'MATRIX', 'MATRIX', 'Talk Crosspoints',
      `<table class="coms-matrix" aria-label="COMS crosspoints: sources down, destinations across"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table>`, 3);
    // the IFBs: into the Monitoring rack's bay as they are (their element is display: contents)
    if (this.opts.part === 'ifb') this.el.innerHTML = ifbs;
    else this.el.innerHTML = `<div class="wbs-bay ir-bay coms-bay">${m451}${lines}${matrix}</div>`;
  }

  private click(e: Event): void {
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xp]');
    if (x) { coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, on: !coms.xp(x.dataset.src!, x.dataset.dst!).on } }); this.render(); return; }
    const t = (e.target as HTMLElement).closest<HTMLElement>('button[data-ir-mod]');
    if (!t) return;
    const mod = t.dataset.irMod!, key = t.dataset.irKey!, s = coms.s;
    if (mod === 'M451') {
      if (key === 'op_talk' || key === 'prod_talk' || key === 'slate') coms.set({ [key]: !s[key] });
      else if (key === 'to_ALL') coms.set({ all: !BUSES.every((b) => coms.xp('TALK', b).on) });
      else if (key.startsWith('to_')) { const dst = key.slice(3); coms.set({ xp: { src: 'TALK', dst, on: !coms.xp('TALK', dst).on } }); }
    } else if (mod.startsWith('M494.')) {
      const d = `LINE${mod.slice(5)}`;
      if (key === 'talk') coms.set({ xp: { src: 'TALK', dst: d, on: !coms.xp('TALK', d).on } });
      else if (key === 'cue') coms.set({ xp: { src: 'PROGRAM', dst: d, on: !coms.xp('PROGRAM', d).on } });
      else if (key === 'party') coms.set({ xp: { src: d, dst: 'PARTY', on: !coms.xp(d, 'PARTY').on } });
    } else if (mod.startsWith('IFB') && key === 'bus') {
      coms.set({ ifb: { n: +mod.slice(3), bus: BUSES[+t.dataset.irVal!] } });
    }
    this.render();
  }

  /** a crosspoint's level, a step of `d` dB */
  private nudge(x: HTMLElement, d: number): void {
    const cur = coms.xp(x.dataset.src!, x.dataset.dst!);
    const db = Math.max(-60, Math.min(10, Math.round((cur.db + d) * 2) / 2));
    coms.set({ xp: { src: x.dataset.src, dst: x.dataset.dst, db, on: true } });
    const t = x.querySelector('.coms-db');
    if (t) t.textContent = db ? dB(db) : '';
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
    if (!coms.online) return;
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
      IFB1: { keyed: !!s.ifb[0]?.keyed }, IFB2: { keyed: !!s.ifb[1]?.keyed },
    };
    for (const n of LINES) {
      const d = `LINE${n}`;
      lamps[`M494.${n}`] = { talk: coms.xp('TALK', d).on, cue: coms.xp('PROGRAM', d).on, party: coms.xp(d, 'PARTY').on, rx: hot(s.src_dbfs[d]), tx: hot(s.dst_dbfs[d]) };
    }
    for (const n of IFBS) BUSES.forEach((b, i) => { lamps[`IFB${n}`][`bus${i}`] = s.ifb[n - 1]?.bus === b; });
    this.el.querySelectorAll<HTMLElement>('[data-coms]').forEach((m) => {
      const l = lamps[m.dataset.coms!] ?? {};
      m.querySelectorAll<HTMLElement>('[data-ir-lamp]').forEach((e) => e.classList.toggle('lit', on && !!l[e.dataset.irLamp!]));
    });
    const bar = (e: HTMLElement, db: number | undefined) => e.style.setProperty('--h', `${Math.max(0, Math.min(100, (((db ?? -120) + 60) / 60) * 100)).toFixed(0)}%`);
    this.el.querySelectorAll<HTMLElement>('[data-src-bar]').forEach((e) => bar(e, s.src_dbfs[e.dataset.srcBar!]));
    this.el.querySelectorAll<HTMLElement>('[data-dst-bar]').forEach((e) => bar(e, s.dst_dbfs[e.dataset.dstBar!]));
  }

  /** What a COMS control is on the Audio Tap, for the card a resting pointer opens (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    if (!this.el.contains(el)) return null;
    const h = el as HTMLElement;
    const mod = h.closest<HTMLElement>('[data-coms]') ?? h.closest('.ir-slot')?.querySelector<HTMLElement>('[data-coms]');
    const module = mod?.getAttribute('aria-label') ?? 'COMS';
    const does = 'Ward-Beck COMS: talk buses TB 1–4, coms lines 1–8, the party bus and two IFBs, every one an MXL flow (wbs-coms-…)';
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
      const body = m === 'M451' ? { [key]: k.get() } : m.startsWith('IFB') ? { ifb: { n: +m.slice(3), depth_db: k.get() } }
        : { xp: { src: key === 'talk_db' ? 'TALK' : 'PROGRAM', dst: `LINE${m.slice(5)}`, db: k.get() } };
      return post(k.k.label, `${dB(k.get())} dB`, `${k.k.min} … ${k.k.max} dB`, body, m === 'M451' ? key : m.startsWith('IFB') ? `ifb[${+m.slice(3) - 1}].depth_db` : 'xp');
    }
    if (m === 'M451') {
      if (key === 'to_ALL') return post('ALL', String(BUSES.every((b) => coms.xp('TALK', b).on)), 'true | false: TALK to TB 1–4 and PARTY', { all: true }, 'xp["TALK>…"]');
      if (key.startsWith('to_')) { const d = key.slice(3); return post(`TALK to ${nice(d)}`, String(coms.xp('TALK', d).on), 'true | false', { xp: { src: 'TALK', dst: d, on: !coms.xp('TALK', d).on } }, `xp["TALK>${d}"]`); }
      const v = (coms.s as any)[key];
      return post(key.replace('_', ' ').toUpperCase(), String(v), 'true | false', { [key]: !v }, key);
    }
    if (m.startsWith('M494.')) {
      const d = `LINE${m.slice(5)}`;
      const [src, dst] = key === 'talk' ? ['TALK', d] : key === 'cue' ? ['PROGRAM', d] : [d, 'PARTY'];
      return post(key.toUpperCase(), String(coms.xp(src, dst).on), 'true | false', { xp: { src, dst, on: !coms.xp(src, dst).on } }, `xp["${src}>${dst}"]`);
    }
    if (m.startsWith('IFB') && key === 'bus') {
      const n = +m.slice(3);
      return post('INTERRUPT FROM', coms.s.ifb[n - 1]?.bus ?? '', BUSES.join(' | '), { ifb: { n, bus: BUSES[+(h.dataset.irVal ?? 0)] } }, `ifb[${n - 1}].bus`);
    }
    return null;
  }
}
