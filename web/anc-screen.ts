/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ANC receiver of a panel: a long red dot-matrix screen that shows the last chat line (or the metadata, or the
 * caption) of an ST 2110-40 stream, and the overlay that a touch on it opens: the history, the group, and a reply.
 *
 * Why: the user asked for it (user, 2026-12-16): on the M7886 announcer turret "a read only display of a chat", a "big
 * long dot matrix" below HEADSET; on the M7880 "below the masking tape … the ANC receiver for this panel as well", "as
 * wide as the module"; "if the user touches the message a history should take over the panel as an overlay they can
 * escape from", "as well as a place to reply to the production senders and the group they are in".
 *
 * Why a separate file: the receivers are the Tap's ANC module (/api/anc/panels), not /api/coms, and the overlay is one
 * job. Used by index.ts: `ancScreen` draws the window on a face, `ancPanels.paint` writes the message, `openAnc`
 * opens the overlay.
 */
import { ShownTimer, isShown } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';
import { dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { esc } from './names';

/** One receiver as GET /api/anc/panels gives it. */
interface Short { addr: string; src: string; src_name: string; group: string; port: number; kind: string; from: string; text: string; error: string; live: boolean }
/** One chat line of the history. */
interface Line { at: number; tc: string; sender: string; name: string; text: string; seq: number }
/** One receiver with its history (GET /api/anc/panels?panel=<id>). */
interface Long extends Short { id: string; sender: string; lines: Line[]; people: { sender: string; name: string }[]; sources: { key: string; name: string }[] }

/** Gives the words of a message: who said it, then the line. Why: the screen and its title. */
const words = (p?: Short): string => (!p || !p.text ? '' : p.from ? `${p.from}: ${p.text}` : p.text);

/**
 * Gives the window on a face for receiver `id` (stn1 … 8, pnl1 … 8), `cols` characters wide. It starts dark; paint()
 * writes it. Why: a message must not draw the face again.
 */
export const ancScreen = (id: string, style: string, cols: number): string =>
  `<div class="coms-screen coms-anc" data-coms-anc="${id}" data-coms-anc-cols="${cols}" role="button" tabindex="0" style="${style}" aria-label="Messages: touch for the history and a reply"></div>`;

/** The client of the receivers. Why: all faces share one poll. */
class AncPanels {
  private all: Record<string, Short> = {};
  /** Polls four times a second while a screen shows. Why: a message shows soon, and the stream sends it only on a change. */
  private timer = new ShownTimer(250, () => void this.poll());
  private busy = false;
  private roots = new Set<HTMLElement>();

  /** Polls while `seen` shows, and paints the screens under `root`. Why: the view calls it once. */
  watch(seen: Element, root: HTMLElement): void { this.roots.add(root); this.timer.watch(seen); }

  /** Gets each receiver. An older Tap without them leaves the screens dark. */
  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await fetch(`${tapBase()}/api/anc/panels`, { cache: 'no-store' });
      this.all = r.ok ? ((await r.json()) as { panels?: Record<string, Short> }).panels ?? {} : {};
    } catch { this.all = {}; } finally { this.busy = false; }
    this.roots.forEach((r) => { if (isShown(r)) this.paint(r); });
  }

  /** Writes the message of each screen under `root` that changed. Why: after a poll, and after the face is drawn. */
  paint(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-coms-anc]').forEach((e) => {
      const p = this.all[e.dataset.comsAnc!], t = words(p);
      const key = `${t}|${p?.src_name || p?.addr || ''}|${p?.error ?? ''}`;
      if (e.dataset.shown === key && e.firstElementChild) return;
      e.dataset.shown = key;
      e.innerHTML = dotNameSvg(t, +e.dataset.comsAncCols!, 'red');
      e.title = `${t || 'No message'} (from ${p?.src_name || p?.addr || 'no ANC stream'}${p?.error ? `, ${p.error}` : ''}; touch: history and reply)`;
    });
  }
}
/** The one client of the receivers. */
export const ancPanels = new AncPanels();

/** Closes the open overlay, or null. Why: one at a time. */
let shut: (() => void) | null = null;

/**
 * Opens the overlay over the module of `screen`: the group (its stream and who is in it), the history, and the reply.
 * `name` is the panel's name: its replies carry it. Esc, BACK or a touch outside closes it.
 *
 * Why: it is an element of the page, not of the module, because a rack draws its modules again (rack-patch.ts) and the
 * words that are being typed must stay.
 */
export function openAnc(screen: HTMLElement, name: string): void {
  shut?.();
  const id = screen.dataset.comsAnc!, mod = screen.closest<HTMLElement>('.wbs-mod');
  if (!mod) return;
  const url = `${tapBase()}/api/anc/panels?panel=${id}`;
  const o = document.createElement('div');
  o.className = 'coms-anc-over';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-label', `${name}: messages`);
  o.innerHTML = `<header><strong>${esc(name)}</strong><label>GROUP <select class="coms-anc-src" aria-label="The ANC stream that this panel receives"></select></label><button type="button" class="wbs-key" data-anc-back>BACK</button></header>
    <div class="coms-anc-people" role="group" aria-label="Reply to"></div>
    <ol class="coms-anc-log" aria-live="polite"></ol>
    <form><input type="text" maxlength="200" autocomplete="off" placeholder="REPLY" aria-label="Reply"><button type="submit" class="wbs-key">SEND</button></form>
    <p class="coms-anc-err" role="alert"></p>`;
  document.body.append(o);
  const $ = <T extends HTMLElement>(s: string) => o.querySelector<T>(s)!;
  const log = $('.coms-anc-log'), who = $('.coms-anc-people'), src = $<HTMLSelectElement>('.coms-anc-src'), input = $<HTMLInputElement>('input'), err = $('.coms-anc-err');
  /** The person that the reply names ("" = the whole group). */
  let to = '';
  let drawn = '', faces = '', list = '', dead = false;

  // Over the module, where it is now.
  const place = () => {
    const now = document.contains(mod) ? mod : document.querySelector<HTMLElement>(`[data-coms-anc="${id}"]`)?.closest<HTMLElement>('.wbs-mod');
    const r = now?.getBoundingClientRect();
    if (!r?.width) { close(); return; }
    Object.assign(o.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  };
  const draw = (d: Long) => {
    const people = d.people.filter((p) => p.sender !== d.sender);
    if (to && !people.some((p) => p.name === to)) to = '';
    const f = JSON.stringify([people, to]);
    if (f !== faces) {
      faces = f;
      const key = (v: string, label: string) => `<button type="button" class="wbs-key${v === to ? ' active' : ''}" aria-pressed="${v === to}" data-anc-to="${esc(v)}">${esc(label)}</button>`;
      who.innerHTML = key('', 'THE GROUP') + people.map((p) => key(p.name, p.name)).join('');
    }
    const s = JSON.stringify([d.sources, d.addr, d.src]);
    if (s !== list && document.activeElement !== src) {
      list = s;
      const opts: [string, string][] = [['', 'NONE'], ['@own', 'THIS TAP'], ...d.sources.map((x): [string, string] => [x.key, x.name])];
      const cur = d.src || d.addr;
      if (!opts.some(([v]) => v === cur)) opts.push([cur, d.src_name || cur]);
      src.innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
    }
    const h = JSON.stringify(d.lines.length ? d.lines : [d.kind, d.text]);
    if (h !== drawn) {
      const end = log.scrollTop + log.clientHeight >= log.scrollHeight - 30 || !drawn;
      drawn = h;
      log.innerHTML = d.lines.map((l) => `<li${l.sender === d.sender ? ' class="mine"' : ''}><time>${new Date(l.at * 1000).toLocaleTimeString([], { hour12: false })}</time><b>${esc(l.name || '?')}</b><span>${esc(l.text)}</span></li>`).join('')
        || `<li><span>${d.text ? esc(d.text) : 'No messages yet.'}</span></li>`;
      if (end) log.scrollTop = log.scrollHeight;
    }
    err.textContent = d.error;
  };
  const load = async () => {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (dead) return;
      if (r.ok) draw(await r.json() as Long); else err.textContent = 'This Tap has no ANC receivers for the panels: update it.';
    } catch { if (!dead) err.textContent = 'NO TAP'; }
  };
  /** Sends a change of this receiver. Gives true when the Tap took it; else it shows the reason. */
  const post = async (body: Record<string, string>): Promise<boolean> => {
    try {
      const r = await fetch(`${tapBase()}/api/anc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ panels: { [id]: body } }) });
      const d = await r.json().catch(() => ({})) as { error?: string; refused?: string };
      if (r.ok && !d.error && !d.refused) { void load(); return true; }
      err.textContent = d.error || d.refused || `the Tap answered ${r.status}`;
    } catch { err.textContent = 'NO TAP: not sent'; }
    return false;
  };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const out = (e: PointerEvent) => { if (!o.contains(e.target as Node)) close(); };
  const timer = window.setInterval(() => { place(); void load(); }, 500);
  function close(): void {
    if (dead) return;
    dead = true;
    clearInterval(timer);
    o.remove();
    removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true); removeEventListener('resize', place);
    shut = null;
  }
  shut = close;
  addEventListener('keydown', key, true); addEventListener('pointerdown', out, true); addEventListener('resize', place);
  o.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-anc-back]')) { close(); return; }
    const p = t.closest<HTMLElement>('[data-anc-to]');
    if (p) { to = p.dataset.ancTo!; who.querySelectorAll<HTMLElement>('[data-anc-to]').forEach((b) => { const on = b === p; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }); input.focus(); }
  });
  src.addEventListener('change', () => { list = ''; void post(src.value === '@own' || !src.value ? { addr: src.value } : { src: src.value }); src.blur(); });
  $<HTMLFormElement>('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    // All in the group read an ANC line; a name at its start says who it is for.
    void post({ line: to ? `@${to} ${text}` : text, name }).then((ok) => { if (ok) input.value = ''; });
  });
  place();
  void load();
  input.focus({ preventScroll: true });
}
