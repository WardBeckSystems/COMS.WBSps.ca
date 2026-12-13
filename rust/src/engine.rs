// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The COMS engine: the 48 kHz worker thread that reads the receivers, runs the M451, the matrix, the turrets and the
//! IFBs, and writes each output flow.
//!
//! Why a separate file: the audio loop is one job, apart from the API (lib.rs), the receivers (inputs.rs), the chains
//! (chain.rs) and the store (store.rs). plugin.rs calls `start` (re-exported from lib.rs).

use crate::chain::{chain_module, rack_out, wire_chains, Ret, CHAIN};
use crate::failover::Select;
use crate::inputs::{hw_inputs, Hw, In};
use crate::store::restore;
use crate::turret::turret_block;
use crate::{cue_slot, flow_id, lin, own_flow, panel, state, Coms, DESTS, IFBS, IFB_BUSES, IFB_HOLD_S, IFB_KEY_DBFS, IFB_ORDER, KINDS, LINES, RATE, ROUTER, RX, SLATE_DBFS, SLATE_HZ, SOURCES};
use std::collections::BTreeMap;
use std::sync::Arc;
use std::time::{Duration, Instant};
use wbs_mxl::{engine, MxlFlow};
use wbs_rackio::{lock, Reader, MAX_BLOCK, RING_S};

/// Makes and registers an MXL output flow wbs-coms-<id> with `ch` channels at 48 kHz. Why: each COMS output is a flow
/// that the router and the receivers can take.
fn open(id: &str, label: &str, ch: usize) -> Arc<MxlFlow> {
    let e = engine();
    let f = Arc::new(MxlFlow::new(&e.shm_base_dir(), &e.domain_id(), &flow_id(id), label, RATE, ch, RATE as usize * RING_S, 256, "rack"));
    wbs_mxl::register_flow(f.clone());
    f
}

/// Starts the engine once: it loads coms.json, starts the worker and wires the turrets' chains after 2 s.
///
/// Why: the plugin starts it when the MXL engine is up. The clock of this machine sets the 48 kHz rate.
pub fn start() {
    restore();
    std::thread::Builder::new().name("coms".into()).spawn(worker).ok();
    // Wire the turrets' chains when the racks are up and the mic sends exist.
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(2));
        wire_chains();
    });
}

/// Runs the engine until the Tap stops: each 5 ms it takes the new samples of each receiver, mixes one block and
/// writes each output.
///
/// Why: the intercom must run all the time, also when no face shows. While the Tap sleeps (#36), it waits, then
/// starts again from the head of each receiver.
fn worker() {
    let outs: Vec<Option<Arc<MxlFlow>>> = DESTS
        .iter()
        .map(|d| {
            let label = match *d {
                "PARTY" => "COMS Party Bus".to_string(),
                d if d.starts_with("TB") => format!("COMS Talk Bus {}", &d[2..]),
                d if d.starts_with("AUX") => format!("COMS Talk to AUX {}", &d[3..]),
                d if d.starts_with("ZONE") => format!("COMS Talk to ZONE {}", &d[4..]),
                d if !own_flow(d) => return None,
                d => match panel(d) {
                    Some(("PNL", n)) => format!("COMS Panel {n} Transmit"),
                    Some((_, n)) => format!("COMS Line {n} Transmit"),
                    None => format!("COMS {d}"),
                },
            };
            Some(open(d, &label, 1))
        })
        .collect();
    let ifb_out: Vec<Arc<MxlFlow>> = (1..=IFBS).map(|i| open(&format!("ifb{i}"), &format!("IFB SEND {i}"), 2)).collect();
    let stn_out: Vec<Arc<MxlFlow>> = (1..=LINES).map(|i| open(&format!("stn{i}"), &format!("M7886 Announcer {i} (speaker, headset L, R)"), 3)).collect();
    // The voice of each announcer alone (user, 2026-12-06: "all the announcers should feed this by default"; the
    // POD16s of the P160, P160.WBSps.ca/rust start): its own receive (stn<n>) while MIC ON is latched or TALKBACK
    // held, on wbs-coms-mic1 … 8.
    let mic_out: Vec<Arc<MxlFlow>> = (1..=LINES).map(|i| open(&format!("mic{i}"), &format!("M7886 Announcer {i} Mic"), 1)).collect();
    // The raw mic of each turret goes out to its chain (GATE → EQ → COMP), and the engine reads the end of the chain back.
    let chain_send: Vec<Arc<MxlFlow>> = (1..=LINES).map(|i| open(&format!("stnin{i}"), &format!("M7886 Announcer {i} Mic Send"), 1)).collect();
    let mut chain_ret: Vec<Ret> = (1..=LINES).map(|i| Ret::new(rack_out(&chain_module(i, CHAIN.len() - 1)))).collect();
    wbs_log::info("coms", "COMS: talk buses, lines, party bus and IFBs transmitting");
    let mut ins: BTreeMap<&str, In> = RX.iter().map(|k| (*k, In::default())).collect();
    // The router's transmitters: always read (a missing one is silence, not an error).
    let mut rtr: Vec<In> = ROUTER.iter().map(|(_, f)| In { src: f.to_string(), ..In::default() }).collect();
    // The receiver slot of each panel: line1 … 8, pnl1 … 8, stn1 … 8 (the order of SOURCES).
    let slots: Vec<String> = KINDS.iter().flat_map(|k| (1..=LINES).map(move |i| format!("{}{i}", k.to_ascii_lowercase()))).collect();
    // The A/B select of each panel (#91): its WebRTC backup leg wbs-webrtc-<slot>, opened when a peer writes it.
    let mut sel: Vec<Select> = slots.iter().map(|k| Select::new(k)).collect();
    let mut clock = Instant::now();
    let mut tries = Instant::now() - Duration::from_secs(10);
    let (mut env, mut phase) = (0.0f64, 0.0f64);
    let (atk, rel) = (1.0 - (-1.0 / (0.001 * RATE as f64)).exp(), 1.0 - (-1.0 / (1.0 * RATE as f64)).exp());
    loop {
        std::thread::sleep(Duration::from_millis(5));
        // Asleep (#36: nothing needs the Tap): wait here, then start from now, with each receiver at its head.
        if wbs_rackio::demand::wait_awake() {
            clock = Instant::now();
            for i in ins.values_mut().chain(rtr.iter_mut()).chain(sel.iter_mut().map(|s| &mut s.backup)) {
                if let Some(r) = &i.r {
                    i.cursor = r.head().unwrap_or(i.cursor);
                }
            }
        }
        // Open the receivers again when they change, and each second.
        {
            let mut g = lock(state());
            if g.dirty || tries.elapsed() >= Duration::from_secs(1) {
                g.dirty = false;
                tries = Instant::now();
                let mut errs = Vec::new();
                for k in RX {
                    let want = g.rx.get(k).cloned().unwrap_or_default();
                    let i = ins.get_mut(k).unwrap();
                    if i.src != want {
                        *i = In { src: want.clone(), ..In::default() };
                    }
                    if let Some(dev) = want.strip_prefix("hw:") {
                        if i.hw.is_none() {
                            match Hw::open(dev) {
                                Some(h) => { i.hw = Some(h); }
                                None => errs.push(format!("{k}: {dev}: no parec")),
                            }
                        }
                        let label = hw_inputs().iter().find(|x| x["id"] == want.as_str()).and_then(|x| x["label"].as_str().map(String::from)).unwrap_or_else(|| dev.to_string());
                        g.labels.insert(k.to_string(), label);
                    } else if !want.is_empty() && i.r.is_none() {
                        match Reader::open(&want) {
                            Some(r) => {
                                i.cursor = r.head().unwrap_or(0);
                                if r.rate() != RATE {
                                    errs.push(format!("{k}: {} Hz (COMS runs at {RATE})", r.rate()));
                                }
                                g.labels.insert(k.to_string(), r.label());
                                i.r = Some(r);
                            }
                            None => errs.push(format!("{k}: {want} not found")),
                        }
                    }
                }
                g.errors = errs;
                for i in chain_ret.iter_mut().filter(|i| i.r.is_none()) {
                    if let Some(r) = Reader::open(&i.src) {
                        i.cursor = r.head().unwrap_or(0);
                        i.r = Some(r);
                    }
                }
                for i in rtr.iter_mut().chain(sel.iter_mut().map(|s| &mut s.backup)).filter(|i| i.r.is_none()) {
                    if let Some(r) = Reader::open(&i.src) {
                        i.cursor = r.head().unwrap_or(0);
                        i.r = Some(r);
                    }
                }
            }
        }
        let n = ((clock.elapsed().as_secs_f64() * RATE as f64) as usize).min(MAX_BLOCK);
        if n == 0 {
            continue;
        }
        clock += Duration::from_secs_f64(n as f64 / RATE as f64);
        let mut take = |k: &str, st: bool| ins.get_mut(k).unwrap().take(n, st);
        let (op, prod, pgm) = (take("op", false), take("prod", false), take("program", false));
        // The own receive of each panel: LINE1 … 8, PNL1 … 8, STN1 … 8 (the order of SOURCES).
        let mut panels: Vec<Vec<f64>> = slots.iter().map(|k| { let [m, _] = take(k, false); m }).collect();
        let ifb_pgm: Vec<[Vec<f64>; 2]> = (1..=IFBS).map(|i| take(&format!("ifb{i}"), true)).collect();
        let rets: Vec<[Vec<f64>; 2]> = (1..=IFBS).map(|i| take(&format!("ret{i}"), false)).collect();
        // The own CUE input of each line and panel, by its destination.
        let cue_in: BTreeMap<&str, Vec<f64>> = DESTS.iter().filter_map(|d| cue_slot(d).map(|c| (*d, { let [m, _] = take(&c, false); m }))).collect();
        let routed: Vec<Vec<f64>> = rtr.iter_mut().map(|i| { let [m, _] = i.take(n, false); m }).collect();
        // A or B for each panel: the PCM receive, or its WebRTC backup when the PCM stops (#91, failover.rs).
        let now = Instant::now();
        let dt = n as f64 * 1000.0 / RATE as f64;
        let ab: Vec<Option<&'static str>> = slots.iter().zip(sel.iter_mut()).zip(panels.iter_mut())
            .map(|((k, s), l)| s.pick(&ins[k.as_str()], l, dt, now).map(|leg| leg.name())).collect();

        // Send the raw mic of each turret to its chain. Use the chain's output when the chain runs (else the dry mic).
        let mut live = [false; LINES];
        for (i, l) in panels[2 * LINES..].iter_mut().enumerate() {
            wbs_mxl::write_planar(&chain_send[i], std::slice::from_ref(l));
            let x = &mut chain_ret[i];
            if x.alive() {
                if let Some(wet) = x.take(n) {
                    *l = wet;
                    live[i] = true;
                }
            }
        }
        let mut g = lock(state());
        g.ab = slots.iter().zip(ab).filter_map(|(k, a)| Some((k.clone(), a?))).collect();
        for (t, on) in g.stn.iter_mut().zip(live) {
            t.chain_live = on;
        }
        // The mic of each turret: its own receive is heard only while MIC ON is latched or TALKBACK held.
        for (l, t) in panels[2 * LINES..].iter_mut().zip(g.stn.iter()) {
            if !t.open() { l.fill(0.0); }
        }
        for (o, l) in mic_out.iter().zip(panels[2 * LINES..].iter()) {
            wbs_mxl::write_planar(o, std::slice::from_ref(l));
        }
        // The M451: the keyed mics, the compressor, the level and the slate.
        let (thr, lvl) = (g.threshold_db, lin(g.level_db));
        let mut talk = vec![0.0f64; n];
        let mut gr_max = 0.0f64;
        for i in 0..n {
            let mut v = 0.0;
            if g.op_talk { v += op[0][i]; }
            if g.prod_talk { v += prod[0][i]; }
            let a = v.abs();
            env += (a - env) * if a > env { atk } else { rel };
            let over = 20.0 * env.max(1e-9).log10() - thr;
            let gr = if over > 0.0 { (over * (1.0 - 1.0 / 5.0)).min(30.0) } else { 0.0 };
            gr_max = gr_max.max(gr);
            let mut s = v * lin(-gr) * lvl;
            if g.slate {
                phase = (phase + SLATE_HZ / RATE as f64) % 1.0;
                s += lin(SLATE_DBFS) * (std::f64::consts::TAU * phase).sin();
            }
            talk[i] = s;
        }
        g.gr_db = gr_max;
        let src: BTreeMap<&str, &Vec<f64>> = [("TALK", &talk), ("PROGRAM", &pgm[0])].into_iter()
            .chain(SOURCES[2..2 + 3 * LINES].iter().zip(&panels).map(|(k, l)| (*k, l)))
            .chain(ROUTER.iter().zip(&routed).map(|((k, _), v)| (*k, v))).collect();
        for (k, v) in &src {
            g.src_peak.insert(k.to_string(), peak(v));
        }
        // The own CUE input of a line or panel, when it has one, in place of PROGRAM.
        let cues: BTreeMap<&str, &Vec<f64>> = cue_in.iter()
            .filter(|(d, _)| cue_slot(d).is_some_and(|c| g.rx.get(&c).is_some_and(|f| !f.is_empty())))
            .map(|(d, v)| (*d, v)).collect();
        let mix = mix_block(&g, &src, &cues, n);
        for (j, d) in DESTS.iter().enumerate() {
            g.dst_peak.insert(d.to_string(), peak(&mix[d]));
            if let Some(o) = &outs[j] {
                wbs_mxl::write_planar(o, &[mix[d].clone()]);
            }
        }
        // Each turret hears its own STN n mix: the speaker and the two headset sides at their levels. The speaker is
        // dimmed while the turret's patched mic is open (COMS#3, turret.rs).
        for (i, o) in stn_out.iter().enumerate() {
            let line = &mix[DESTS[DESTS.iter().position(|d| *d == "STN1").unwrap() + i]];
            let patched = g.rx.get(&format!("stn{}", i + 1)).is_some_and(|f| !f.is_empty());
            let out = turret_block(&mut g.stn[i], line, patched);
            g.stn[i].peak = out.iter().map(|c| peak(c)).fold(0.0, f64::max);
            wbs_mxl::write_planar(o, &out);
        }
        // The IFBs: each input of the order is a gate that is open while it talks. The first open input is heard over
        // the program, and the program goes down while one is open.
        let (down, up) = (1.0 / (0.01 * RATE as f64), 1.0 / (0.5 * RATE as f64));
        let silent = vec![0.0f64; n];
        for (k, r) in rets.iter().enumerate() { g.ret_peak[k] = peak(&r[0]); }
        for k in 0..IFBS {
            let low = lin(g.ifb[k].depth_db);
            let sigs: Vec<&Vec<f64>> = g.ifb[k].order.iter().map(|o| {
                let o = o.as_str();
                if IFB_BUSES.contains(&o) { &mix[o] } else { src.get(o).copied().unwrap_or(&silent) }
            }).collect();
            let hot: Vec<bool> = sigs.iter().map(|v| peak(v) > lin(IFB_KEY_DBFS)).collect();
            let f = &mut g.ifb[k];
            for j in 0..IFB_ORDER {
                f.hold[j] = if hot[j] && !f.order[j].is_empty() { IFB_HOLD_S * RATE as f64 } else { (f.hold[j] - n as f64).max(0.0) };
            }
            f.live = (0..IFB_ORDER).find(|j| f.hold[*j] > 0.0);
            let talk: &Vec<f64> = f.live.map(|j| sigs[j]).unwrap_or(&silent);
            // The matrix's own crosspoints into this IFB are always heard. The program goes down while they talk.
            let direct = &mix[format!("IFB{}", k + 1).as_str()];
            let target = if f.live.is_some() || peak(direct) > lin(IFB_KEY_DBFS) { low } else { 1.0 };
            let mut out = [vec![0.0; n], vec![0.0; n]];
            for i in 0..n {
                f.g = if f.g > target { (f.g - down).max(target) } else { (f.g + up).min(target) };
                for c in 0..2 {
                    out[c][i] = ifb_pgm[k][c][i] * f.g + talk[i] + direct[i];
                }
            }
            g.ifb_peak[k] = peak(&out[0]).max(peak(&out[1]));
            wbs_mxl::write_planar(&ifb_out[k], &out);
        }
    }
}

/// Gives the loudest sample of a block (linear). Why: the meters and the IFB gates.
fn peak(v: &[f64]) -> f64 {
    v.iter().fold(0.0f64, |m, x| m.max(x.abs()))
}

/// Mixes one block of the matrix. Each destination is the sum of its crosspoints that are on, each at its send level.
/// For a line or a panel, PROGRAM is its own CUE input when `cues` has one. Then the party line: each LINE, PNL and
/// STN on it hears the party minus its own voice (mix-minus).
///
/// Why: the worker and the tests use it. Only the crosspoints that are on are added.
pub(crate) fn mix_block(g: &Coms, src: &BTreeMap<&str, &Vec<f64>>, cues: &BTreeMap<&str, &Vec<f64>>, n: usize) -> BTreeMap<&'static str, Vec<f64>> {
    let mut mix: BTreeMap<&'static str, Vec<f64>> = DESTS.iter().map(|d| (*d, vec![0.0; n])).collect();
    // Only the crosspoints that are on (most of the 32 × 57 are off).
    for ((s, d), x) in g.xp.iter().filter(|(_, x)| x.on) {
        if s == d {
            continue;
        }
        let (Some(m), Some(v)) = (mix.get_mut(d.as_str()), src.get(s.as_str())) else { continue };
        let v = if s == "PROGRAM" { cues.get(d.as_str()).copied().unwrap_or(v) } else { v };
        let k = lin(x.db);
        for (o, v) in m.iter_mut().zip(v.iter()) {
            *o += k * v;
        }
    }
    let party = mix["PARTY"].clone();
    for l in &SOURCES[2..2 + 3 * LINES] {
        let x = g.xp(l, "PARTY");
        if !x.on {
            continue;
        }
        let (k, Some(own)) = (lin(x.db), src.get(l)) else { continue };
        let m = mix.get_mut(l).unwrap();
        for i in 0..n.min(own.len()) {
            m[i] += party[i] - k * own[i];
        }
    }
    mix
}
