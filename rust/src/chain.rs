// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The processing chains of the turrets: each M7886 turret's mic goes through a gate, an EQ and a compressor of the
//! insert racks.
//!
//! The user asked for it (user, 2026-12-10: "Right beside each announcer turret I would like an EQ and Compressor and
//! GATE. So turret then channel of processing for the microphone").
//!
//! Why a separate file: the chains are one job: their names, their wiring over /api/racks, and the read of their
//! output. lib.rs re-exports the names; engine.rs reads the output.

use crate::{flow_id, LINES};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::{Duration, Instant};
use wbs_mxl::engine;
use wbs_rackio::Reader;

/// The modules of a turret's mic chain, in the order of the signal: gate, EQ, compressor.
///
/// Why: the user asked for this order (user, 2026-12-10: "turret then channel of processing for the microphone"; "in
/// the turret the gate comes before the eq").
pub const CHAIN: [&str; 3] = ["M467", "M462B", "M466"];
/// Gives the rack module at place `k` of the chain of turret `n` (1-based): M467.41, M462B.41, M466.41 for STN 1 …
/// .48. Why: each turret has its own three modules.
pub fn chain_module(n: usize, k: usize) -> String {
    format!("{}.{}", CHAIN[k], 40 + n)
}
/// Gives the output flow of a rack module (the name that apps/racks gives it). Why: each place of a chain takes the
/// output of the place before.
pub fn rack_out(id: &str) -> String {
    format!("wbs-rack-{}", id.to_ascii_lowercase().replace('.', "-"))
}
/// Gives the source of place `k` of the chain of turret `n`: the turret's mic send, then the output of the module
/// before. Why: `wire_chains` sets it.
pub fn chain_source(n: usize, k: usize) -> String {
    if k == 0 { flow_id(&format!("stnin{n}")) } else { rack_out(&chain_module(n, k - 1)) }
}

/// The end of a turret's chain: the output of the M466 (its last place), read while it moves.
///
/// Why: the engine uses the processed mic while the chain runs, and the dry mic when it stops.
pub(crate) struct Ret {
    pub(crate) src: String,
    pub(crate) r: Option<Reader>,
    pub(crate) cursor: usize,
    /// The head that was last seen, and when it last moved.
    head: Option<usize>,
    moved: Instant,
    /// The reader waits for a writer that went back (inputs.rs `wait`).
    holding: bool,
}

impl Ret {
    /// Makes a reader of a chain output that is not open yet. Why: the engine opens it when the flow exists.
    pub(crate) fn new(src: String) -> Ret {
        Ret { src, r: None, cursor: 0, head: None, moved: Instant::now(), holding: false }
    }
    /// Tells if the MXL engine made this flow again (a rack module's output was built again). Our reader then has the
    /// old flow, and the caller lets it go without a read.
    ///
    /// Why: a read of a closed flow makes its files again at the old size under the new writer.
    fn replaced(&self) -> bool {
        match &self.r {
            Some(Reader::Own(f)) => engine().flow(&self.src).is_none_or(|g| !Arc::ptr_eq(&g, f)),
            _ => false,
        }
    }
    /// Tells if the output is open and moved in the last 300 ms. Why: the engine does not wait for a module that
    /// stopped; the mic goes dry.
    pub(crate) fn alive(&mut self) -> bool {
        if self.replaced() {
            self.r = None;
        }
        let Some(r) = &self.r else { return false };
        let h = r.head();
        if h != self.head {
            self.head = h;
            self.moved = Instant::now();
        }
        h.is_some() && self.moved.elapsed() < Duration::from_millis(300)
    }
    /// Gives max. `n` samples (mono: its first channel), then silence. Gives None when it has none. Why: the engine
    /// takes one block of the processed mic.
    pub(crate) fn take(&mut self, n: usize) -> Option<Vec<f64>> {
        if self.replaced() {
            self.r = None;
        }
        let r = self.r.as_ref()?;
        let Some(head) = r.head() else {
            self.r = None;
            return None;
        };
        let len = r.len().max(1);
        // The same waiting and landing rules as the receivers (inputs.rs `wait`, `land`, Ward-Beck-Audio-Tap#35, #62).
        let a = (head + len - self.cursor) % len;
        if crate::inputs::wait(a, n, len, &mut self.holding).is_some() {
            return None;
        }
        self.cursor = crate::inputs::land(self.cursor, a, n, len).0;
        let a = ((head + len - self.cursor) % len).min(n);
        if a == 0 {
            return None;
        }
        let c = r.read(self.cursor, a);
        self.cursor = (self.cursor + a) % len;
        let mut out: Vec<f64> = c.first()?.iter().map(|v| *v as f64).collect();
        out.resize(n, 0.0);
        Some(out)
    }
}

/// Tells if place `k` of turret `n`'s chain must be wired again: it receives nothing, or it receives the turret's own
/// mic send or a module of its own chain but not the one before it (a chain wired in an older order: EQ, compressor,
/// gate). A source from outside the chain is the user's pick and stays.
///
/// Why: the user, 2026-12-13: "gate first", "then eq", "then comp". A Tap whose racks kept the old order (M462B fed
/// by the mic send, the M467 after the M466) is put right at start.
pub fn needs_wiring(n: usize, k: usize, now: &str) -> bool {
    if now.is_empty() {
        return true;
    }
    let own = now == flow_id(&format!("stnin{n}")) || (0..CHAIN.len()).any(|j| now == rack_out(&chain_module(n, j)));
    own && now != chain_source(n, k)
}

/// Wires the turrets' chains: it sets the source of each module of each chain over the racks' own API, unless the
/// module already receives its place in the chain or a pick of the user (a source from outside the chain stays).
///
/// Why: the user asked for it (user, 2026-12-10: "each turret needs this rack setup"). Without /api/racks, the mics
/// stay dry.
pub(crate) fn wire_chains() {
    for n in 1..=LINES {
        for k in 0..CHAIN.len() {
            let id = chain_module(n, k);
            if rack_source(&id).is_some_and(|s| !needs_wiring(n, k, &s)) {
                continue;
            }
            let body = json!({"id": id, "source": chain_source(n, k)}).to_string();
            match wbs_plugin::route_post("/api/racks", &body) {
                Some(Ok(_)) => wbs_log::info("coms", &format!("TURRET {n}: {id} receives {}", chain_source(n, k))),
                Some(Err(e)) => wbs_log::warn("coms", &format!("TURRET {n}: {id}: {e}")),
                None => {
                    wbs_log::warn("coms", "no /api/racks in this TAP: the turrets' mics stay dry");
                    return;
                }
            }
        }
    }
}

/// Gives the source that a rack module has now (None: no such module yet). Why: `wire_chains` keeps a source that is set.
fn rack_source(id: &str) -> Option<String> {
    let Some(Ok(wbs_plugin::reply::Reply::Json(_, body))) = wbs_plugin::route_get("/api/racks", "") else { return None };
    let v: Value = serde_json::from_slice(&body).ok()?;
    v.pointer(&format!("/racks/{}/source", id.replace('~', "~0").replace('/', "~1"))).and_then(Value::as_str).map(str::to_string)
}

#[cfg(test)]
mod order_tests {
    use super::*;

    /// Gate first, then EQ, then compressor (user, 2026-12-13).
    #[test]
    fn gate_then_eq_then_comp() {
        assert_eq!(CHAIN, ["M467", "M462B", "M466"]);
        assert_eq!(chain_source(1, 0), flow_id("stnin1"));
        assert_eq!(chain_source(1, 1), "wbs-rack-m467-41");
        assert_eq!(chain_source(1, 2), "wbs-rack-m462b-41");
    }

    /// A chain left in the old order (EQ, compressor, gate) is wired again; the right one and a user's pick stay.
    #[test]
    fn old_order_is_wired_again() {
        // the old order of turret 1
        assert!(needs_wiring(1, 1, &flow_id("stnin1")), "M462B fed by the mic send");
        assert!(!needs_wiring(1, 2, "wbs-rack-m462b-41"), "M466 after the M462B is right");
        assert!(needs_wiring(1, 0, "wbs-rack-m466-41"), "M467 after the M466");
        // the right order
        assert!(!needs_wiring(1, 0, &flow_id("stnin1")));
        assert!(!needs_wiring(1, 1, "wbs-rack-m467-41"));
        // nothing, and a user's pick from outside the chain
        assert!(needs_wiring(3, 0, ""));
        assert!(!needs_wiring(1, 0, "wbs-flow-master-stereo"));
        // another turret's chain is outside this one
        assert!(!needs_wiring(1, 0, "wbs-rack-m466-42"));
    }
}
