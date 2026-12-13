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
use crate::turret::turret_into;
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
    // Named, so the COMPUTER SPREAD bills it to COMS (Ward-Beck-Audio-Tap#29).
    std::thread::Builder::new()
        .name("coms-wire".into())
        .spawn(|| {
            std::thread::sleep(Duration::from_secs(2));
            wire_chains();
        })
        .ok();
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
    // Each receiver in the order of RX, with its block (two channels: mono in [0], or stereo), kept from pass to pass.
    let mut ins: Vec<In> = RX.iter().map(|_| In::default()).collect();
    let mut rx_buf: Vec<[Vec<f64>; 2]> = RX.iter().map(|_| [Vec::new(), Vec::new()]).collect();
    // The router's transmitters: always read (a missing one is silence, not an error).
    let mut rtr: Vec<In> = ROUTER.iter().map(|(_, f)| In { src: f.to_string(), ..In::default() }).collect();
    let mut rtr_buf: Vec<[Vec<f64>; 2]> = ROUTER.iter().map(|_| [Vec::new(), Vec::new()]).collect();
    // The receiver slot of each panel: line1 … 8, pnl1 … 8, stn1 … 8 (the order of SOURCES), and its place in RX.
    let slots: Vec<String> = KINDS.iter().flat_map(|k| (1..=LINES).map(move |i| format!("{}{i}", k.to_ascii_lowercase()))).collect();
    let slot_rx: Vec<usize> = slots.iter().map(|k| rx_index(k)).collect();
    // The program and the return of each IFB, the own CUE input of each destination, in RX; the IFB destinations.
    let ifb_rx: Vec<usize> = (1..=IFBS).map(|i| rx_index(&format!("ifb{i}"))).collect();
    let ret_rx: Vec<usize> = (1..=IFBS).map(|i| rx_index(&format!("ret{i}"))).collect();
    let cue_rx: Vec<Option<(String, usize)>> = DESTS.iter().map(|d| cue_slot(d).map(|c| { let j = rx_index(&c); (c, j) })).collect();
    let ifb_dst: Vec<usize> = (1..=IFBS).map(|i| dst_index(&format!("IFB{i}"))).collect();
    let stn_dst = dst_index("STN1");
    let stn_keys: Vec<String> = (1..=LINES).map(|i| format!("stn{i}")).collect();
    // The A/B select of each panel (#91): its WebRTC backup leg wbs-webrtc-<slot>, opened when a peer writes it.
    let mut sel: Vec<Select> = slots.iter().map(|k| Select::new(k)).collect();
    // The blocks that the mix makes, kept from pass to pass (no allocation per pass: docs/ELASTIC-DSP.md R4).
    let mut talk: Vec<f64> = Vec::new();
    let mut silent: Vec<f64> = Vec::new();
    let mut mix: Vec<Vec<f64>> = DESTS.iter().map(|_| Vec::new()).collect();
    let mut party: Vec<f64> = Vec::new();
    let mut stn_buf: [Vec<f64>; 3] = [Vec::new(), Vec::new(), Vec::new()];
    let mut ifb_buf: [Vec<f64>; 2] = [Vec::new(), Vec::new()];
    let mut ab: Vec<Option<&'static str>> = vec![None; slots.len()];
    let dropouts = wbs_rackio::dropouts::counter("coms");
    let mut clock = Instant::now();
    let mut tries = Instant::now() - Duration::from_secs(10);
    let (mut env, mut phase) = (0.0f64, 0.0f64);
    let (atk, rel) = (1.0 - (-1.0 / (0.001 * RATE as f64)).exp(), 1.0 - (-1.0 / (1.0 * RATE as f64)).exp());
    loop {
        std::thread::sleep(Duration::from_millis(5));
        // A pass is due each 5 ms; one 50 ms late has lost its margin (docs/ELASTIC-DSP.md step 1).
        dropouts.tick(Duration::from_millis(50));
        // Asleep (#36: nothing needs the Tap): wait here, then start from now, with each receiver at its head.
        if wbs_rackio::demand::wait_awake() {
            dropouts.rest();
            clock = Instant::now();
            for i in ins.iter_mut().chain(rtr.iter_mut()).chain(sel.iter_mut().map(|s| &mut s.backup)) {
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
                for (j, k) in RX.iter().enumerate() {
                    let want = g.rx.get(*k).cloned().unwrap_or_default();
                    let i = &mut ins[j];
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
        // One block of each receiver: the IFB programs stereo, the others mono.
        for (j, (i, b)) in ins.iter_mut().zip(rx_buf.iter_mut()).enumerate() {
            i.take_into(n, ifb_rx.contains(&j), b);
        }
        for (i, b) in rtr.iter_mut().zip(rtr_buf.iter_mut()) {
            i.take_into(n, false, b);
        }
        // A or B for each panel: the PCM receive, or its WebRTC backup when the PCM stops (#91, failover.rs).
        let now = Instant::now();
        let dt = n as f64 * 1000.0 / RATE as f64;
        for (k, s) in sel.iter_mut().enumerate() {
            let j = slot_rx[k];
            ab[k] = s.pick(&ins[j], &mut rx_buf[j][0], dt, now).map(|leg| leg.name());
        }

        // Send the raw mic of each turret to its chain. Use the chain's output when the chain runs (else the dry mic).
        let mut live = [false; LINES];
        for i in 0..LINES {
            let l = &mut rx_buf[slot_rx[2 * LINES + i]][0];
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
        set_ab(&mut g.ab, &slots, &ab);
        for (t, on) in g.stn.iter_mut().zip(live) {
            t.chain_live = on;
        }
        // The mic of each turret: its own receive is heard only while MIC ON is latched or TALKBACK held.
        for i in 0..LINES {
            let l = &mut rx_buf[slot_rx[2 * LINES + i]][0];
            if !g.stn[i].open() { l.fill(0.0); }
            wbs_mxl::write_planar(&mic_out[i], std::slice::from_ref(l));
        }
        // The M451: the keyed mics, the compressor, the level and the slate.
        let (thr, lvl) = (g.threshold_db, lin(g.level_db));
        talk.clear();
        talk.resize(n, 0.0);
        silent.clear();
        silent.resize(n, 0.0);
        let (op, prod) = (&rx_buf[rx_index("op")][0], &rx_buf[rx_index("prod")][0]);
        let mut gr_max = 0.0f64;
        for i in 0..n {
            let mut v = 0.0;
            if g.op_talk { v += op[i]; }
            if g.prod_talk { v += prod[i]; }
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
        // The sources in the order of SOURCES: TALK, PROGRAM, the 24 panels, the router's transmitters.
        let pgm = rx_index("program");
        let src = |k: usize| -> &[f64] {
            match k {
                0 => &talk,
                1 => &rx_buf[pgm][0],
                k if k < 2 + 3 * LINES => &rx_buf[slot_rx[k - 2]][0],
                k => &rtr_buf[k - 2 - 3 * LINES][0],
            }
        };
        for (k, name) in SOURCES.iter().enumerate() {
            set_peak(&mut g.src_peak, name, peak(src(k)));
        }
        // The own CUE input of a line or panel, when it has one, in place of PROGRAM.
        let cue = |d: usize| -> Option<&[f64]> {
            let (c, j) = cue_rx[d].as_ref()?;
            g.rx.get(c).is_some_and(|f| !f.is_empty()).then(|| rx_buf[*j][0].as_slice())
        };
        mix_into(&g, &src, &cue, n, &mut mix, &mut party);
        for (j, d) in DESTS.iter().enumerate() {
            set_peak(&mut g.dst_peak, d, peak(&mix[j]));
            if let Some(o) = &outs[j] {
                wbs_mxl::write_planar(o, std::slice::from_ref(&mix[j]));
            }
        }
        // Each turret hears its own STN n mix: the speaker and the two headset sides at their levels. The speaker is
        // dimmed while the turret's patched mic is open (COMS#3, turret.rs).
        for (i, o) in stn_out.iter().enumerate() {
            let patched = g.rx.get(&stn_keys[i]).is_some_and(|f| !f.is_empty());
            turret_into(&mut g.stn[i], &mix[stn_dst + i], patched, &mut stn_buf);
            g.stn[i].peak = stn_buf.iter().map(|c| peak(c)).fold(0.0, f64::max);
            wbs_mxl::write_planar(o, &stn_buf);
        }
        // The IFBs: each input of the order is a gate that is open while it talks. The first open input is heard over
        // the program, and the program goes down while one is open.
        let (down, up) = (1.0 / (0.01 * RATE as f64), 1.0 / (0.5 * RATE as f64));
        for (k, j) in ret_rx.iter().enumerate() { g.ret_peak[k] = peak(&rx_buf[*j][0]); }
        for k in 0..IFBS {
            let low = lin(g.ifb[k].depth_db);
            let sigs: [&[f64]; IFB_ORDER] = std::array::from_fn(|j| {
                let o = g.ifb[k].order[j].as_str();
                if IFB_BUSES.contains(&o) {
                    mix[dst_index(o)].as_slice()
                } else {
                    SOURCES.iter().position(|s| *s == o).map_or(silent.as_slice(), &src)
                }
            });
            let hot: [bool; IFB_ORDER] = std::array::from_fn(|j| peak(sigs[j]) > lin(IFB_KEY_DBFS));
            let f = &mut g.ifb[k];
            for j in 0..IFB_ORDER {
                f.hold[j] = if hot[j] && !f.order[j].is_empty() { IFB_HOLD_S * RATE as f64 } else { (f.hold[j] - n as f64).max(0.0) };
            }
            f.live = (0..IFB_ORDER).find(|j| f.hold[*j] > 0.0);
            let talk: &[f64] = f.live.map(|j| sigs[j]).unwrap_or(&silent);
            // The matrix's own crosspoints into this IFB are always heard. The program goes down while they talk.
            let direct = &mix[ifb_dst[k]];
            let target = if f.live.is_some() || peak(direct) > lin(IFB_KEY_DBFS) { low } else { 1.0 };
            let ifb_pgm = &rx_buf[ifb_rx[k]];
            for o in ifb_buf.iter_mut() {
                o.clear();
                o.resize(n, 0.0);
            }
            for i in 0..n {
                f.g = if f.g > target { (f.g - down).max(target) } else { (f.g + up).min(target) };
                for c in 0..2 {
                    ifb_buf[c][i] = ifb_pgm[c][i] * f.g + talk[i] + direct[i];
                }
            }
            g.ifb_peak[k] = peak(&ifb_buf[0]).max(peak(&ifb_buf[1]));
            wbs_mxl::write_planar(&ifb_out[k], &ifb_buf);
        }
    }
}

/// Gives the place of receiver `k` in RX. Why: the engine keeps its receivers in a Vec in the order of RX.
fn rx_index(k: &str) -> usize {
    RX.iter().position(|r| *r == k).expect("a COMS receiver")
}

/// Gives the place of destination `d` in DESTS. Why: the mix keeps one block for each destination, in this order.
fn dst_index(d: &str) -> usize {
    DESTS.iter().position(|x| *x == d).expect("a COMS destination")
}

/// Sets the peak of `k` in a meter map: in place, a new key only the first time. Why: no String per pass.
fn set_peak(m: &mut BTreeMap<String, f64>, k: &str, v: f64) {
    match m.get_mut(k) {
        Some(p) => *p = v,
        None => {
            m.insert(k.to_string(), v);
        }
    }
}

/// Sets the A/B legs of the panels in the state: only when one changed. Why: no map and no Strings per pass.
fn set_ab(m: &mut BTreeMap<String, &'static str>, slots: &[String], ab: &[Option<&'static str>]) {
    let same = m.len() == ab.iter().flatten().count() && slots.iter().zip(ab).all(|(k, a)| a.is_none_or(|a| m.get(k) == Some(&a)));
    if !same {
        *m = slots.iter().zip(ab).filter_map(|(k, a)| Some((k.clone(), (*a)?))).collect();
    }
}

/// Gives the loudest sample of a block (linear). Why: the meters and the IFB gates.
fn peak(v: &[f64]) -> f64 {
    v.iter().fold(0.0f64, |m, x| m.max(x.abs()))
}

/// Mixes one block of the matrix into `mix` (one block for each destination, in the order of DESTS, kept by the
/// caller). Each destination is the sum of its crosspoints that are on, each at its send level. For a line or a
/// panel, PROGRAM is its own CUE input when `cue` gives one. Then the party line: each LINE, PNL and STN on it hears
/// the party minus its own voice (mix-minus). `src(k)` gives source k of SOURCES; `party` is a buffer for the copy.
///
/// Why: the worker and the tests use it. Only the crosspoints that are on are added. It does not allocate once the
/// buffers have the capacity (docs/ELASTIC-DSP.md R4, Ward-Beck-Audio-Tap#17).
pub(crate) fn mix_into<'a>(
    g: &Coms,
    src: &impl Fn(usize) -> &'a [f64],
    cue: &impl Fn(usize) -> Option<&'a [f64]>,
    n: usize,
    mix: &mut Vec<Vec<f64>>,
    party: &mut Vec<f64>,
) {
    mix.resize_with(DESTS.len(), Vec::new);
    for m in mix.iter_mut() {
        m.clear();
        m.resize(n, 0.0);
    }
    // Only the crosspoints that are on (most of the 32 × 57 are off).
    for ((s, d), x) in g.xp.iter().filter(|(_, x)| x.on) {
        if s == d {
            continue;
        }
        let (Some(di), Some(si)) = (DESTS.iter().position(|x| x == d), SOURCES.iter().position(|x| x == s)) else { continue };
        let v = if s == "PROGRAM" { cue(di).unwrap_or_else(|| src(si)) } else { src(si) };
        let k = lin(x.db);
        for (o, v) in mix[di].iter_mut().zip(v.iter()) {
            *o += k * v;
        }
    }
    party.clear();
    party.extend_from_slice(&mix[dst_index("PARTY")]);
    for (si, l) in SOURCES.iter().enumerate().take(2 + 3 * LINES).skip(2) {
        let x = g.xp(l, "PARTY");
        if !x.on {
            continue;
        }
        let (k, own) = (lin(x.db), src(si));
        let m = &mut mix[dst_index(l)];
        for i in 0..n.min(own.len()) {
            m[i] += party[i] - k * own[i];
        }
    }
}

/// Mixes one block like `mix_into`, from maps by name, and gives each destination's block by name.
/// Why: the tests set the sources by name.
#[cfg(test)]
pub(crate) fn mix_block(g: &Coms, src: &BTreeMap<&str, &Vec<f64>>, cues: &BTreeMap<&str, &Vec<f64>>, n: usize) -> BTreeMap<&'static str, Vec<f64>> {
    let silent = vec![0.0; n];
    let by_k = |k: usize| -> &[f64] { src.get(SOURCES[k]).map_or(silent.as_slice(), |v| v.as_slice()) };
    let cue = |d: usize| -> Option<&[f64]> { cues.get(DESTS[d]).map(|v| v.as_slice()) };
    let (mut mix, mut party) = (Vec::new(), Vec::new());
    mix_into(g, &by_k, &cue, n, &mut mix, &mut party);
    DESTS.iter().copied().zip(mix).collect()
}
