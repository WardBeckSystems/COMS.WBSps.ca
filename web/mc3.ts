/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MICROCOM III in the INTERCOM rack (user, 2026-12-05: "the Microcom software emulation … the software from the
 * microcom 3 … I would like that repository to be tied to this … AND the intercom emulator running in rust as a module
 * behind the scenes"): the MicroCOM III Assignment Software of the Microcom-Simulator repo (submodule
 * Microcom-Simulator/, src/mc3), its 80 × 25 screen on a four-module face.
 *
 * Its matrix engine (32 productions × 64 ports) runs in the Ward-Beck Audio Tap (Microcom-Simulator rust/, /api/microcom): the
 * WebSocket the software expects carried over the Tap's HTTP (open / send / poll / close). Without the Tap the
 * simulator's own engine runs in this browser (a SharedWorker, saved in IndexedDB), so the screen always works. The
 * software's status panel says which ("Matrix Engine: Ward-Beck Audio Tap" / "this browser").
 *
 * Started the first time the module shows; the canvas is one element, moved into the module whenever the rack is drawn
 * again.
 */

import { App } from '../Microcom-Simulator/src/mc3/core/app';
import type { WsLike } from '../Microcom-Simulator/src/mc3/core/engine';
import { CanvasRenderer } from '../Microcom-Simulator/src/mc3/canvas';
import { keyOf } from '../Microcom-Simulator/src/mc3/webkeys';
import { openEngineSocket } from '../Microcom-Simulator/src/local/socket';

const DAEMON = 'http://localhost:8467';
const API = `${DAEMON}/api/microcom`;

const CONNECTING = 0, OPEN = 1, CLOSING = 2, CLOSED = 3;

/** The engine's WebSocket, over the Tap's HTTP: open → hello + snapshot; each send answers with its reply and what
 *  waited; a poll every 150 ms drains the broadcasts. */
class TapSocket implements WsLike {
  readyState = CONNECTING;
  onopen: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  private id = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.call('open', {}).then((r) => {
      if (!r || typeof r.id !== 'number') return this.fail();
      this.id = r.id;
      this.readyState = OPEN;
      this.onopen?.({});
      this.deliver(r.msgs);
      this.poll();
    });
  }

  private async call(op: string, body: Record<string, unknown> | null): Promise<Record<string, any> | null> {
    try {
      const r = body === null
        ? await fetch(`${API}/${op}?id=${this.id}`, { cache: 'no-store' })
        : await fetch(`${API}/${op}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }

  private deliver(msgs: unknown): void {
    if (!Array.isArray(msgs)) return;
    for (const m of msgs) if (this.readyState === OPEN) this.onmessage?.({ data: JSON.stringify(m) });
  }

  private poll(): void {
    this.timer = setTimeout(async () => {
      if (this.readyState !== OPEN) return;
      const r = await this.call('poll', null);
      if (!r) return this.fail();
      this.deliver(r.msgs);
      this.poll();
    }, 150);
  }

  send(data: string): void {
    if (this.readyState !== OPEN) return;
    let msg: unknown;
    try { msg = JSON.parse(data); } catch { return; }
    void this.call('send', { id: this.id, data: msg }).then((r) => (r ? this.deliver(r.msgs) : this.fail()));
  }

  private fail(): void {
    if (this.readyState === CLOSED) return;
    this.readyState = CLOSED;
    if (this.timer) clearTimeout(this.timer);
    this.onerror?.({});
    this.onclose?.({});
  }

  close(): void {
    if (this.readyState >= CLOSING) return;
    if (this.id) void this.call('close', { id: this.id });
    this.fail();
  }
}

/** Where the matrix engine runs: the Tap's, or this browser's. Asked once, when the screen first shows; the software
 *  says which on its own status panel ("Matrix Engine:"). */
let engine: 'tap' | 'browser' = 'browser';

async function tapHasEngine(): Promise<boolean> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 1500);
  try {
    const r = await fetch(API, { cache: 'no-store', signal: ctl.signal });
    return r.ok && !!(await r.json())?.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

let canvas: HTMLCanvasElement | null = null;
let renderer: CanvasRenderer | null = null;
let started = false;

/** The screen: one canvas for the page, keyboard to the software while it has focus. */
function screenCanvas(): HTMLCanvasElement {
  if (canvas) return canvas;
  const c = document.createElement('canvas');
  c.className = 'mc3-canvas';
  c.tabIndex = 0;
  c.setAttribute('aria-label', 'MICROCOM III, 80 × 25 screen: click to type');
  canvas = c;
  return c;
}

function start(c: HTMLCanvasElement): void {
  if (started) return;
  started = true;
  const prod = (() => { try { return Number(localStorage.getItem('mc3.prod') ?? '1') - 1; } catch { return 0; } })();
  const app = new App({
    url: 'ws://microcom/ws',
    factory: () => (engine === 'tap' ? new TapSocket() : openEngineSocket('ws://microcom/ws') as unknown as WsLike),
    server: '-',
    production: Number.isFinite(prod) ? prod : 0,
    host: {
      beep: () => {},
      print: (name: string, text: string) => {
        const url = URL.createObjectURL(new Blob([Uint8Array.from(text, (ch) => ch.charCodeAt(0) & 0xff)], { type: 'text/plain' }));
        const a = document.createElement('a');
        a.href = url; a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return `${name} (download)`;
      },
      quit: () => { app.rt.screen.fill(0, 0, 24, 79, 0x07); app.rt.screen.put(0, 0, 0x07, 'MicroCOM III terminated.'); },
    },
  });
  renderer = new CanvasRenderer(c, app.rt.screen);
  let lastProd = app.ws.current;
  app.rt.screen.onChange(() => {
    if (app.ws.current === lastProd) return;
    lastProd = app.ws.current;
    try { localStorage.setItem('mc3.prod', String(lastProd + 1)); } catch { /* private window */ }
  });
  // the keys go to the software, not to the XTM's own shortcuts, while the screen has focus
  c.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if (k === null) return;
    e.preventDefault();
    e.stopPropagation();
    app.rt.push(k);
  });
  c.addEventListener('paste', (e) => {
    e.preventDefault();
    const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
    for (const s of seg.segment((e.clipboardData?.getData('text') ?? '').replace(/[\r\n]+/g, ''))) app.rt.push(s.segment);
  });
  c.addEventListener('mousedown', () => c.focus());
  fit();
  app.rt.start();
  void tapHasEngine().then((tap) => {
    engine = tap ? 'tap' : 'browser';
    app.ctx.server = tap ? 'Ward-Beck Audio Tap' : 'this browser';
    void app.run();
  });
}

/** Size the screen's pixels to its glass (the canvas then fills it). */
function fit(): void {
  const c = canvas, glass = c?.parentElement;
  if (!c || !renderer || !glass) return;
  // the rack's CSS zoom (--rack-z) counted, so the letters are drawn at the size they show
  const z = (glass as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  const w = glass.clientWidth * z, h = glass.clientHeight * z;
  if (!w || !h) return;
  renderer.resize(w, h);
  c.style.width = '100%';
  c.style.height = '100%';
}

let seen: IntersectionObserver | null = null;
let sized: ResizeObserver | null = null;
/** Put the screen into a module's glass (`[data-mc3]`); the software starts the first time it shows. */
export function mountMc3(glass: HTMLElement): void {
  const c = screenCanvas();
  if (c.parentElement === glass) return;
  const focused = document.activeElement === c;
  glass.replaceChildren(c);
  if (focused) c.focus();
  seen?.disconnect();
  seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { start(c); fit(); } });
  seen.observe(glass);
  sized?.disconnect();
  sized = new ResizeObserver(() => fit());
  sized.observe(glass);
}

/** A place's intercom show (Placements.WBSps.ca, each placement's `intercom`; tools/intercom-shows.mjs). */
export interface IntercomShow {
  show: string;
  /** "1" … "32": [mnemonic, role]: 1-24 the key panels, 25-32 the talent on IFB */
  ports: Record<string, [string, string]>;
  /** a panel's mnemonic → the mnemonics its talk-listen keys reach, in key order */
  keys: Record<string, string[]>;
}

const TL = 0xc0;
const SLICE = 64;

/**
 * Load a place's show into the MICROCOM production on screen (user, 2026-12-10: "the intercom simulator that is there to
 * connect to the microcom should have shows … each show should be one of these places. when a place is changed, the
 * show should be loaded up"; names and routes): the production's name, each port's mnemonic and role, and the panels'
 * talk-listen keys (the keys a panel's station has keep their places; the other key functions stay). Through the engine
 * the screen uses: the Tap's, else this browser's. Resolves to what was loaded, or why not.
 */
export async function loadIntercomShow(s: IntercomShow): Promise<string> {
  const tap = await tapHasEngine();
  const ws: WsLike = tap ? new TapSocket() : (openEngineSocket('ws://microcom/ws') as unknown as WsLike);
  const prod = (() => { try { return Math.max(0, Number(localStorage.getItem('mc3.prod') ?? '1') - 1) || 0; } catch { return 0; } })();
  const bus = new Map(Object.entries(s.ports).map(([b, [mn]]) => [mn, Number(b)]));
  return new Promise<string>((done) => {
    let over = false;
    const quit = (why: string) => {
      if (over) return; // closing raises onerror too
      over = true;
      clearTimeout(t);
      done(why);
      try { ws.close(); } catch { /* gone */ }
    };
    const t = setTimeout(() => quit('no answer from the MICROCOM engine'), 8000);
    const send = (m: Record<string, unknown>) => ws.send(JSON.stringify(m));
    ws.onerror = () => quit('the MICROCOM engine went away');
    ws.onmessage = (ev) => {
      let m: any;
      try { m = JSON.parse(String(ev.data)); } catch { return; }
      if (m?.t === 'error') console.warn('[intercom show]', m);
      if (m?.t !== 'cfg' || m.facility !== prod) return;
      // the talk-listen keys in each panel's own key places, the show's order; the other functions left
      const keys: Record<string, [number, number][]> = {};
      for (const [b, [mn]] of Object.entries(s.ports)) {
        const cur: [number, number][] | undefined = m.cfg?.keys?.[b];
        if (!cur) continue;
        const want = (s.keys[mn] ?? []).map((x) => bus.get(x)).filter((x): x is number => !!x);
        let i = 0;
        keys[b] = cur.map(([code, attr]) => (attr === TL && code > 0 && code <= SLICE ? (i < want.length ? [want[i++]!, TL] : [0, 0]) : [code, attr]));
      }
      send({ t: 'setcfg', facility: prod, changes: { keys } });
      // the Tap's sends are each a POST of their own: time for the last to land before the link closes
      setTimeout(() => quit(`${s.show} on PROD${String(prod + 1).padStart(2, '0')} (${tap ? 'Tap' : 'this browser'})`), 1500);
    };
    ws.onopen = () => {
      send({ t: 'facmeta', facility: prod, meta: { name: s.show } });
      const mnemonic: Record<string, string> = {}, desc: Record<string, string> = {};
      for (const [b, [mn, role]] of Object.entries(s.ports)) { mnemonic[b] = mn.padEnd(4).slice(0, 4); desc[b] = role; }
      send({ t: 'setcfg', facility: prod, changes: { mnemonic, desc } });
      for (const [b, [, role]] of Object.entries(s.ports)) send({ t: 'meta', gid: prod * SLICE + Number(b), meta: { role } });
      send({ t: 'getcfg', facility: prod });
    };
  });
}
