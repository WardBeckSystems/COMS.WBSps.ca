/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What each key cell of a line or panel is assigned to.
 *
 * Why: the user asked for it (user, 2026-12-12: "i should be able to click on any of these... and assign it a new key
 * or a talk back module"). Each of the nine cells of an M494 (LINE n) or an M7880 (PNL n) is by default its line,
 * PARTY (its own cell) or ALL. A click on the cell's name screen assigns it any destination of the intercom: a talk
 * bus (TB 1-4), a line, a panel, a turret, PARTY, an IFB, an AUX or a zone. The upper key then TALKs to it, the lower
 * key LISTENs to it (when it is a source).
 *
 * Kept in localStorage `xtm.coms.keys` (shared through the STATEBASE of the TAP, like the names): { "LINE3": { "4":
 * "TB1" } }. A cell that is not in it has its default.
 *
 * Used by: web/index.ts (m494Panel, m494Wide, the screens, assign()).
 */

/** The localStorage key. Why: the STATEBASE shares it (Statebase.WBSps.ca/web/statebase.ts SHARED). */
const KEYS_KEY = 'xtm.coms.keys';

/** The last raw text read, and its parse. Why: each render reads the map; parse only when it changed. */
let raw: string | null = null;
let map: Record<string, Record<string, string>> = {};

/** Gives the map, read again when the store changed (another window, or the STATEBASE). */
const read = (): Record<string, Record<string, string>> => {
  let now: string | null = null;
  try { now = localStorage.getItem(KEYS_KEY); } catch { /* no storage: the defaults */ }
  if (now !== raw) {
    raw = now;
    try { map = JSON.parse(now || '{}') ?? {}; } catch { map = {}; }
  }
  return map;
};

/** Gives what cell `i` of `panel` (LINE3, PNL3) is assigned to, or undefined for its default. */
export const keyTarget = (panel: string, i: number): string | undefined => read()[panel]?.[String(i)];

/** Assigns cell `i` of `panel` to `target`; '' gives it back its default. */
export const setKeyTarget = (panel: string, i: number, target: string): void => {
  const m = { ...read() };
  const p = { ...(m[panel] ?? {}) };
  if (target) p[String(i)] = target; else delete p[String(i)];
  if (Object.keys(p).length) m[panel] = p; else delete m[panel];
  const text = JSON.stringify(m);
  try { localStorage.setItem(KEYS_KEY, text); raw = text; map = m; } catch { raw = text; map = m; /* Private window: only for this visit. */ }
};

/** Gives every target assigned on `panel`. Why: the faces light the lamps of the assigned keys. */
export const keyTargets = (panel: string): string[] => Object.values(read()[panel] ?? {});
