// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The COMS rack (the XTM's COMS tab; user, 2026-12-04: "a whole rack called COMS … the M451, the talkback, the
//! headphone interrupt, the bus slating, the coms line, the transmit, the receiver, the party bus … like talk busses
//! … an operator mic … a push button that routes to all of them … these crosspoints and send levels should be
//! adjustable"; four talk buses and four coms lines; 2026-12-04: "make it 8 coms lines").
//!
//! One engine, 48 kHz, every module a face on its crosspoints:
//!   M451 TALKBACK  (Ward-Beck 1977) OPERATOR and PRODUCER mics (MXL receivers), each heard only while its TALK key is
//!                  down (the module's muting switches); summed, compressed 5:1 over a THRESHOLD (1 ms attack, 1 s
//!                  release, 30 dB at most), the LEVEL; SLATE adds the 25 Hz slating oscillator, 20 dB under nominal.
//!                  Its keys are its crosspoints: TB 1 … 4, PARTY, ALL (every destination at once).
//!   M494 LINE ×8   (the remote line talkback / cue module) a coms line: its receiver (what comes back), TALK (the M451
//!                  down the line), CUE (PROGRAM down the line), PARTY (the line joins the party bus and hears it, less
//!                  its own voice: mix-minus).
//!   IFB ×8         (user, 2026-12-08: "make 8 IFBs") the headphone interrupt: a program receiver, lowered DEPTH while the chosen bus talks, the talk over
//!                  it (down in 10 ms, back up in 0.5 s after the talk stops). Each has a RETURN (user, 2026-12-08:
//!                  "Each IFB needs a return"): a receiver, ret1 … ret8, the talent's talkback coming back, metered.
//!   MATRIX         every source × destination: on, and its send level (dB).
//!   M7886 ×8       (user, 2026-12-06: "this should be a turret as well … a rack of these in the intercoms"; "These
//!                  are Announcer Turrets", "new number") STN n, an announcer turret: MIC ON / OFF latch its mic (its
//!                  own receiver, stn<n>) open or shut, TALKBACK holds it open while pressed; SPEAKER LEVEL and HEADSET
//!                  L / R set what it hears (its own STN n mix) on a three-channel flow, wbs-coms-stn1 … (1 speaker,
//!                  2 headset L, 3 headset R); its voice (gated by its MIC keys) on wbs-coms-mic1 …, the P160's POD16s'
//!                  default inputs.
//!   M7880 ×8       PNL n, the wide line panel: its own receive (pnl<n>) and transmit (wbs-coms-pnl<n>), keys as the M494's.
//!
//! Every panel its own endpoint on the matrix (user, 2026-12-09: "the intercom matrix should be much larger", "the
//! announcer turrets and the panels and the intercoms are all different panels", "8 announce turrets, then 8 panels then
//! 8 module panels"): three kinds, eight of each, each with its own row (what it says: its own receive) and its own
//! column (what it hears: its own transmit), no longer sharing LINE n:
//!   LINE n  the M494 line module (receiver line<n>, CUE input cue<n>; transmits wbs-coms-line<n>, "COMS Line n Transmit")
//!   PNL n   the M7880 wide line panel (receiver pnl<n>, CUE input pnlcue<n>; transmits wbs-coms-pnl<n>, "COMS Panel n
//!           Transmit")
//!   STN n   the M7886 announcer turret (receiver stn<n>: its mic, gated by MIC ON / TALKBACK, also out alone on
//!           wbs-coms-mic<n>; it hears its own STN n mix on wbs-coms-stn<n>, 3 ch: speaker, headset L, headset R)
//! Each turret's mic its own processing (user, 2026-12-10: "Right beside each announcer turret I would like an EQ and
//! Compressor and GATE. So turret then channel of processing for the microphone"): STN n's raw receive goes out on
//! wbs-coms-stnin<n> ("M7886 Announcer n Mic Send"), through the racks' M467.<40+n> (gate) → M462B.<40+n> → M466.<40+n>
//! (each module's source the one before's output, wired at start-up over /api/racks, never a user's own pick undone),
//! and the M466's output (wbs-rack-m466-<40+n>) is the turret's mic from then on, gated by MIC ON / TALKBACK as before.
//! While the chain is not running (no racks, a module stopped) the raw receive is heard: dry, never silent. The modules'
//! own IN keys are the bypass. GET says it per turret: stn[i].chain (the three ids), stn[i].chain_live.
//! The party line's mix-minus holds for every one of them on PARTY. An old coms.json (before "layout": 2, when the
//! turret was LINE n's far end) loads with each turret's mic on its line's receiver and hearing what its line heard.
//!
//! Sources: TALK, PROGRAM, LINE1 … 8, PNL1 … 8, STN1 … 8, MXL67-1 … 6 (the router). Destinations: TB1 … TB4
//! (wbs-coms-tb1 …), LINE1 … 8, PNL1 … 8, STN1 … 8, PARTY (wbs-coms-party), IFB1 … 8 (into the IFB, whose two-channel
//! flows are wbs-coms-ifb1 … 8), AUX1 … 4 (wbs-coms-aux1 …). Each a mono MXL flow but the IFBs and the turrets.
//!
//! GET  /api/coms   everything: receivers, keys, crosspoints, levels, meters, the flows
//! POST /api/coms   {rx: {op|prod|program|line1…8|pnl1…8|stn1…8|ifb1…8|cue1…8|pnlcue1…8|ret1…8: flow}} · {op_talk|prod_talk|slate: bool} ·
//!                  {threshold_db: -40…0} · {level_db: -20…10} · {xp: {src, dst, on?, db?: -60…10}} · {all: bool} ·
//!                  {ifb: {n: 1…8, order?: [5 inputs], slot?: 1…5, input?: TB1…TB4|PARTY|a source|"", depth_db?: -40…0}}
//!                  (bus?: the first of the order, as before) ·
//!                  {stn: {n: 1…8, mic?: bool, talkback?: bool, spk_db?|hs_l_db?|hs_r_db?: -60…10}}
//! Kept in coms.json beside the log.

mod plugin;
pub use plugin::plug;

use wbs_rackio::{lock, Reader, MAX_BLOCK, RING_S};
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use wbs_mxl::{engine, MxlFlow};

pub const RATE: u32 = 48000;
/// the three kinds of panel, eight each (user, 2026-12-09: "8 announce turrets, then 8 panels then 8 module panels"),
/// each its own row and column: the M494 lines, the M7880 panels, the M7886 turrets
pub const KINDS: [&str; 3] = ["LINE", "PNL", "STN"];
pub const SOURCES: [&str; 32] = ["TALK", "PROGRAM",
    "LINE1", "LINE2", "LINE3", "LINE4", "LINE5", "LINE6", "LINE7", "LINE8",
    "PNL1", "PNL2", "PNL3", "PNL4", "PNL5", "PNL6", "PNL7", "PNL8",
    "STN1", "STN2", "STN3", "STN4", "STN5", "STN6", "STN7", "STN8",
    "MXL67-1", "MXL67-2", "MXL67-3", "MXL67-4", "MXL67-5", "MXL67-6"];
/// A panel endpoint (LINE n, PNL n, STN n): its kind and number.
pub fn panel(s: &str) -> Option<(&'static str, usize)> {
    KINDS.iter().find_map(|k| s.strip_prefix(k).and_then(|n| n.parse::<usize>().ok()).filter(|n| (1..=LINES).contains(n)).map(|n| (*k, n)))
}
/// The router's transmitters, sources on the matrix too (user, 2026-12-04: "a matrix that matches and includes the
/// router"): the Web Router's MXL67 columns and the flows they write.
pub const ROUTER: [(&str, &str); 6] = [
    ("MXL67-1", "wbs-flow-master-stereo"), ("MXL67-2", "wbs-flow-ref-tone"), ("MXL67-3", "wbs-flow-ref-tone-low"),
    ("MXL67-4", "wbs-flow-bit-spitter"), ("MXL67-5", "wbs-network-ams81"), ("MXL67-6", "wbs-moip-ams81"),
];
/// … then (user, 2026-12-09: "none of those show up on the matrix", "talk to the AUX busses from the matrix") the eight
/// IFBs (talk straight into one: heard over its program, which ducks) and the faders' AUX 1 … 4 (wbs-coms-aux<n>,
/// summed into the AUX before its M479 by Faders.WBSps.ca)
pub const DESTS: [&str; 57] = ["TB1", "TB2", "TB3", "TB4",
    "LINE1", "LINE2", "LINE3", "LINE4", "LINE5", "LINE6", "LINE7", "LINE8",
    "PNL1", "PNL2", "PNL3", "PNL4", "PNL5", "PNL6", "PNL7", "PNL8",
    "STN1", "STN2", "STN3", "STN4", "STN5", "STN6", "STN7", "STN8", "PARTY",
    "IFB1", "IFB2", "IFB3", "IFB4", "IFB5", "IFB6", "IFB7", "IFB8", "AUX1", "AUX2", "AUX3", "AUX4",
    // … and a key per loudspeaker zone (user, 2026-12-10: "each outspeaker M495 needs a key on the intercom"): ZONE<n>
    // (wbs-coms-zone<n>) is zone n's talkback on the place's PA (PLACE.STAGE.WBSps.ca venues zones.rs)
    "ZONE1", "ZONE2", "ZONE3", "ZONE4", "ZONE5", "ZONE6", "ZONE7", "ZONE8",
    "ZONE9", "ZONE10", "ZONE11", "ZONE12", "ZONE13", "ZONE14", "ZONE15", "ZONE16"];
/// a destination with a mono flow of its own (not the IFBs: theirs is the IFB's; not the turrets: theirs is the
/// three-channel wbs-coms-stn<n>)
fn own_flow(d: &str) -> bool { !d.starts_with("IFB") && !d.starts_with("STN") }
/// the receivers: the M451's two mics, the cue feed, each panel's own receive (the eight lines', panels' and turrets'
/// mics), the eight IFBs' programs, then each line's own CUE input (user, 2026-12-06: "the CUE is the input for this
/// user's panel"): set, it is what that line's CUE sends in place of PROGRAM, and the panels' the same (pnlcue<n>);
/// then each IFB's RETURN (the talent's talkback)
pub const RX: [&str; 59] = ["op", "prod", "program",
    "line1", "line2", "line3", "line4", "line5", "line6", "line7", "line8",
    "pnl1", "pnl2", "pnl3", "pnl4", "pnl5", "pnl6", "pnl7", "pnl8",
    "stn1", "stn2", "stn3", "stn4", "stn5", "stn6", "stn7", "stn8",
    "ifb1", "ifb2", "ifb3", "ifb4", "ifb5", "ifb6", "ifb7", "ifb8",
    "cue1", "cue2", "cue3", "cue4", "cue5", "cue6", "cue7", "cue8",
    "pnlcue1", "pnlcue2", "pnlcue3", "pnlcue4", "pnlcue5", "pnlcue6", "pnlcue7", "pnlcue8",
    "ret1", "ret2", "ret3", "ret4", "ret5", "ret6", "ret7", "ret8"];
/// A panel's own CUE input (LINE n: cue<n>, PNL n: pnlcue<n>; the turrets have no CUE key).
fn cue_slot(d: &str) -> Option<String> {
    match panel(d)? {
        ("LINE", n) => Some(format!("cue{n}")),
        ("PNL", n) => Some(format!("pnlcue{n}")),
        _ => None,
    }
}
/// A turret's mic chain, in the order the signal meets them (user, 2026-12-10: "turret then channel of processing for
/// the microphone"): gate, EQ, compressor (user, 2026-12-10: "in the turret the gate comes before the eq").
pub const CHAIN: [&str; 3] = ["M467", "M462B", "M466"];
/// The rack module turret `n` (1-based) has at place `k` of its chain: M467.41, M462B.41, M466.41 for STN 1 … .48.
pub fn chain_module(n: usize, k: usize) -> String {
    format!("{}.{}", CHAIN[k], 40 + n)
}
/// A rack module's output flow (as apps/racks names it).
pub fn rack_out(id: &str) -> String {
    format!("wbs-rack-{}", id.to_ascii_lowercase().replace('.', "-"))
}
/// What place `k` of turret `n`'s chain receives: the turret's mic send, then the module before's output.
pub fn chain_source(n: usize, k: usize) -> String {
    if k == 0 { flow_id(&format!("stnin{n}")) } else { rack_out(&chain_module(n, k - 1)) }
}
/// coms.json's layout: 2 since every panel is its own endpoint (an older save is mapped on load)
const LAYOUT: u64 = 2;
/// the IFBs (user, 2026-12-08: "make 8 IFBs")
pub const IFBS: usize = 8;
/// the coms lines (M494s)
pub const LINES: usize = 8;
/// The slating oscillator: 25 Hz, 20 dB under nominal (-18 dBFS).
const SLATE_HZ: f64 = 25.0;
const SLATE_DBFS: f64 = -38.0;
/// An IFB's interrupt: talk is a peak over this, held this long.
const IFB_KEY_DBFS: f64 = -40.0;
const IFB_HOLD_S: f64 = 0.5;
/// An IFB's INTERRUPT ORDER (user, 2026-12-04: "this needs 5 inputs for interrupt order … this is a gate that opens"):
/// five inputs, each a gate open while it carries talk; the first open one in the order is the one heard.
pub const IFB_ORDER: usize = 5;
pub const IFB_BUSES: [&str; 5] = ["TB1", "TB2", "TB3", "TB4", "PARTY"];

/// What an IFB's interrupt can be: a talk bus, the party bus, or any source of the matrix.
fn ifb_input_ok(s: &str) -> bool {
    s.is_empty() || IFB_BUSES.contains(&s) || SOURCES.contains(&s)
}
/// The first in the order, then the other buses (an old single "bus" made into an order).
fn ifb_default(first: &str) -> [String; IFB_ORDER] {
    let mut v: Vec<String> = vec![first.to_string()];
    v.extend(IFB_BUSES.iter().filter(|b| **b != first).map(|b| b.to_string()));
    std::array::from_fn(|i| v.get(i).cloned().unwrap_or_default())
}

#[derive(Clone, Copy)]
struct Xp {
    on: bool,
    db: f64,
}

/// An M7886 turret (STN n): its mic latched on (MIC ON / OFF), held open (TALKBACK), its three listening levels.
#[derive(Clone, Copy)]
struct Stn {
    mic: bool,
    talkback: bool,
    spk_db: f64,
    hs_l_db: f64,
    hs_r_db: f64,
    peak: f64,
    /// its mic heard through its chain (EQ → COMP → GATE) the last block, not dry
    chain_live: bool,
}
impl Default for Stn {
    fn default() -> Self {
        // the mic on: a line nobody has a station for talks as it always did
        Stn { mic: true, talkback: false, spk_db: 0.0, hs_l_db: 0.0, hs_r_db: 0.0, peak: 0.0, chain_live: false }
    }
}
impl Stn {
    fn open(&self) -> bool { self.mic || self.talkback }
}

#[derive(Clone)]
struct Ifb {
    /// the interrupt order: five inputs, the first open gate heard ("" an empty slot)
    order: [String; IFB_ORDER],
    depth_db: f64,
    /// each gate's hold (samples left open)
    hold: [f64; IFB_ORDER],
    /// the slot being heard (0-based)
    live: Option<usize>,
    g: f64,
}

struct Coms {
    rx: BTreeMap<String, String>,
    labels: BTreeMap<String, String>,
    op_talk: bool,
    prod_talk: bool,
    slate: bool,
    threshold_db: f64,
    level_db: f64,
    xp: BTreeMap<(String, String), Xp>,
    ifb: [Ifb; IFBS],
    stn: [Stn; LINES],
    /// peaks of the last block (linear), sources, destinations and the IFBs
    src_peak: BTreeMap<String, f64>,
    dst_peak: BTreeMap<String, f64>,
    ifb_peak: [f64; IFBS],
    /// each IFB's return (the talent's talkback), its last block's peak
    ret_peak: [f64; IFBS],
    gr_db: f64,
    errors: Vec<String>,
    dirty: bool,
}

fn state() -> &'static Mutex<Coms> {
    static S: OnceLock<Mutex<Coms>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(Coms::new()))
}

impl Coms {
    fn new() -> Coms {
        let ifb = Ifb { order: ifb_default("TB1"), depth_db: -24.0, hold: [0.0; IFB_ORDER], live: None, g: 1.0 };
        Coms {
            rx: BTreeMap::new(),
            labels: BTreeMap::new(),
            op_talk: false,
            prod_talk: false,
            slate: false,
            threshold_db: -20.0,
            level_db: 0.0,
            xp: BTreeMap::new(),
            // IFB n interrupted first by TB n (TB 1 … 4, round again for 5 … 8)
            ifb: std::array::from_fn(|i| Ifb { order: ifb_default(IFB_BUSES[i % 4]), ..ifb.clone() }),
            stn: [Stn::default(); LINES],
            src_peak: BTreeMap::new(),
            dst_peak: BTreeMap::new(),
            ifb_peak: [0.0; IFBS],
            ret_peak: [0.0; IFBS],
            gr_db: 0.0,
            errors: Vec::new(),
            dirty: true,
        }
    }
}

pub fn flow_id(dst: &str) -> String {
    format!("wbs-coms-{}", dst.to_ascii_lowercase())
}

fn dbfs(v: f64) -> f64 {
    if v > 1e-6 { (20.0 * v.log10() * 10.0).round() / 10.0 } else { -120.0 }
}
fn lin(db: f64) -> f64 {
    10f64.powf(db / 20.0)
}

impl Coms {
    fn xp(&self, s: &str, d: &str) -> Xp {
        self.xp.get(&(s.to_string(), d.to_string())).copied().unwrap_or(Xp { on: false, db: 0.0 })
    }
    fn json(&self) -> Value {
        let xp: Map<String, Value> = SOURCES
            .iter()
            .flat_map(|s| DESTS.iter().map(move |d| (*s, *d)))
            .map(|(s, d)| { let x = self.xp(s, d); (format!("{s}>{d}"), json!({"on": x.on, "db": x.db})) })
            .collect();
        let rx: Map<String, Value> = RX
            .iter()
            .map(|k| (k.to_string(), json!({"flow": self.rx.get(*k).cloned().unwrap_or_default(), "label": self.labels.get(*k).cloned().unwrap_or_default()})))
            .collect();
        let m = |p: &BTreeMap<String, f64>, keys: &[&str]| keys.iter().map(|k| (k.to_string(), json!(dbfs(*p.get(*k).unwrap_or(&0.0))))).collect::<Map<String, Value>>();
        json!({
            "sources": &SOURCES[..], "dests": &DESTS[..], "rx_slots": &RX[..], "hw_inputs": hw_inputs(),
            "rx": rx, "op_talk": self.op_talk, "prod_talk": self.prod_talk, "slate": self.slate,
            "threshold_db": self.threshold_db, "level_db": self.level_db, "gr_db": (self.gr_db * 10.0).round() / 10.0,
            "xp": xp,
            "ifb_inputs": IFB_BUSES.iter().chain(SOURCES.iter()).collect::<Vec<_>>(),
            "ifb": self.ifb.iter().enumerate().map(|(i, f)| json!({"n": i + 1, "bus": f.order[0], "order": f.order, "depth_db": f.depth_db,
                "open": f.hold.iter().map(|h| *h > 0.0).collect::<Vec<_>>(), "live": f.live.map(|j| j + 1), "keyed": f.live.is_some(),
                "flow": flow_id(&format!("ifb{}", i + 1)), "dbfs": dbfs(self.ifb_peak[i]),
                "ret": self.rx.get(&format!("ret{}", i + 1)).cloned().unwrap_or_default(), "ret_dbfs": dbfs(self.ret_peak[i])})).collect::<Vec<_>>(),
            "stn": self.stn.iter().enumerate().map(|(i, t)| json!({"n": i + 1, "mic": t.mic, "talkback": t.talkback, "open": t.open(),
                "spk_db": t.spk_db, "hs_l_db": t.hs_l_db, "hs_r_db": t.hs_r_db, "flow": flow_id(&format!("stn{}", i + 1)), "dbfs": dbfs(t.peak),
                "rx": self.rx.get(&format!("stn{}", i + 1)).cloned().unwrap_or_default(), "mic_flow": flow_id(&format!("mic{}", i + 1)),
                "chain": (0..CHAIN.len()).map(|k| chain_module(i + 1, k)).collect::<Vec<_>>(), "chain_live": t.chain_live})).collect::<Vec<_>>(),
            "kinds": KINDS,
            "src_dbfs": m(&self.src_peak, &SOURCES), "dst_dbfs": m(&self.dst_peak, &DESTS),
            "router": ROUTER.iter().map(|(k, f)| (k.to_string(), json!(f))).collect::<Map<String, Value>>(),
            // every destination's output: its own mono flow; a turret's its three-channel wbs-coms-stn<n>
            "flows": DESTS.iter().filter(|d| own_flow(d) || d.starts_with("STN")).map(|d| (d.to_string(), json!(flow_id(d)))).collect::<Map<String, Value>>(),
            "error": self.errors.join("; "),
        })
    }
}

pub fn status() -> Value {
    lock(state()).json()
}

/// The devices the COMS engine made (GET /api/plugins): the M451 master, the eight M494 lines, the eight M7880 panels,
/// the eight M7886 turrets, the eight IFBs and the matrix. Cheap: the state under its lock (no sound-card scan).
pub fn devices() -> Vec<wbs_plugin::Device> {
    devices_of(&lock(state()))
}

fn devices_of(g: &Coms) -> Vec<wbs_plugin::Device> {
    use wbs_plugin::Device;
    let rx = |k: &str| g.rx.get(k).cloned().unwrap_or_default();
    let reads = |ks: &[String]| ks.iter().map(|k| rx(k)).filter(|f| !f.is_empty()).collect::<Vec<_>>();
    let ep = |id: &str| vec![format!("/api/coms#{id}")];
    let mut v = vec![Device {
        id: "m451".into(),
        label: "M451 MASTER".into(),
        kind: "intercom-master".into(),
        on: g.op_talk || g.prod_talk,
        writes: ["TB1", "TB2", "TB3", "TB4", "PARTY"].iter().map(|d| flow_id(d)).collect(),
        reads: reads(&["op".into(), "prod".into(), "program".into()]),
        endpoints: ep("m451"),
        extra: json!({"op_talk": g.op_talk, "prod_talk": g.prod_talk, "slate": g.slate, "threshold_db": g.threshold_db, "level_db": g.level_db}),
    }];
    for (kind, model, label) in [("LINE", "intercom-line", "M494 LINE"), ("PNL", "intercom-panel", "M7880 PANEL")] {
        for n in 1..=LINES {
            let id = format!("{}{n}", kind.to_ascii_lowercase());
            let ks = [id.clone(), cue_slot(&format!("{kind}{n}")).unwrap_or_default()];
            v.push(Device {
                label: format!("{label} {n}"),
                kind: model.into(),
                on: !rx(&id).is_empty(),
                writes: vec![flow_id(&id)],
                reads: reads(&ks),
                endpoints: ep(&id),
                extra: json!({"rx": rx(&id), "cue": rx(&ks[1])}),
                id,
            });
        }
    }
    for (i, t) in g.stn.iter().enumerate() {
        let n = i + 1;
        let id = format!("stn{n}");
        let mut r = reads(std::slice::from_ref(&id));
        r.push(rack_out(&chain_module(n, CHAIN.len() - 1)));
        v.push(Device {
            label: format!("M7886 ANNOUNCER {n}"),
            kind: "announcer-turret".into(),
            on: t.open(),
            writes: vec![flow_id(&id), flow_id(&format!("mic{n}")), flow_id(&format!("stnin{n}"))],
            reads: r,
            endpoints: ep(&id),
            extra: json!({"mic": t.mic, "talkback": t.talkback, "chain": (0..CHAIN.len()).map(|k| chain_module(n, k)).collect::<Vec<_>>(), "chain_live": t.chain_live}),
            id,
        });
    }
    for (i, f) in g.ifb.iter().enumerate() {
        let n = i + 1;
        let id = format!("ifb{n}");
        v.push(Device {
            label: format!("IFB {n}"),
            kind: "ifb".into(),
            on: !rx(&id).is_empty(),
            writes: vec![flow_id(&id)],
            reads: reads(&[id.clone(), format!("ret{n}")]),
            endpoints: ep(&id),
            extra: json!({"order": f.order, "depth_db": f.depth_db, "keyed": f.live.is_some()}),
            id,
        });
    }
    let on = g.xp.values().filter(|x| x.on).count();
    v.push(Device {
        id: "matrix".into(),
        label: "MATRIX".into(),
        kind: "matrix".into(),
        on: on > 0,
        writes: DESTS.iter().filter(|d| d.starts_with("AUX") || d.starts_with("ZONE")).map(|d| flow_id(d)).collect(),
        reads: ROUTER.iter().map(|(_, f)| f.to_string()).collect(),
        endpoints: ep("matrix"),
        extra: json!({"sources": SOURCES.len(), "dests": DESTS.len(), "crosspoints_on": on}),
    });
    v
}

fn f(d: &Value, lo: f64, hi: f64, what: &str) -> Result<f64, String> {
    d.as_f64().map(|v| v.clamp(lo, hi)).ok_or(format!("{what} must be a number"))
}

pub fn post(d: &Map<String, Value>) -> Result<Value, String> {
    let mut g = lock(state());
    if let Some(Value::Object(rx)) = d.get("rx") {
        for (k, v) in rx {
            if !RX.contains(&k.as_str()) {
                return Err(format!("no receiver '{k}' ({})", RX.join(", ")));
            }
            let v = v.as_str().unwrap_or_default().trim().to_string();
            if v.starts_with("wbs-coms-") {
                return Err("a COMS receiver cannot take a COMS output (it would feed back)".into());
            }
            // a turret's mic never its own chain's output (the chain is fed from that mic: it would feed back)
            if let Some(n) = k.strip_prefix("stn").and_then(|n| n.parse::<usize>().ok()) {
                if (0..CHAIN.len()).any(|j| rack_out(&chain_module(n, j)) == v) {
                    return Err(format!("TURRET {n}'s mic cannot take its own chain's output (it would feed back)"));
                }
            }
            g.rx.insert(k.clone(), v);
            g.labels.remove(k);
        }
        g.dirty = true;
    }
    for (k, slot) in [("op_talk", 0), ("prod_talk", 1), ("slate", 2)] {
        if let Some(v) = d.get(k) {
            let b = wbs_pyshim::truthy(v);
            match slot { 0 => g.op_talk = b, 1 => g.prod_talk = b, _ => g.slate = b }
        }
    }
    if let Some(v) = d.get("threshold_db") {
        g.threshold_db = f(v, -40.0, 0.0, "threshold_db")?;
    }
    if let Some(v) = d.get("level_db") {
        g.level_db = f(v, -20.0, 10.0, "level_db")?;
    }
    if let Some(Value::Object(x)) = d.get("xp") {
        let s = x.get("src").and_then(Value::as_str).unwrap_or_default().to_ascii_uppercase();
        let t = x.get("dst").and_then(Value::as_str).unwrap_or_default().to_ascii_uppercase();
        if !SOURCES.contains(&s.as_str()) || !DESTS.contains(&t.as_str()) {
            return Err(format!("xp needs src ({}) and dst ({})", SOURCES.join(", "), DESTS.join(", ")));
        }
        if s == t {
            return Err(format!("{s} cannot feed itself"));
        }
        let mut cur = g.xp(&s, &t);
        if let Some(v) = x.get("on") {
            cur.on = wbs_pyshim::truthy(v);
        }
        if let Some(v) = x.get("db") {
            cur.db = f(v, -60.0, 10.0, "db")?;
        }
        g.xp.insert((s, t), cur);
    }
    if let Some(v) = d.get("all") {
        // the M451's ALL key: the talk to every talk bus and the party bus at once
        let on = wbs_pyshim::truthy(v);
        for t in ["TB1", "TB2", "TB3", "TB4", "PARTY"] {
            let mut cur = g.xp("TALK", t);
            cur.on = on;
            g.xp.insert(("TALK".into(), t.into()), cur);
        }
    }
    if let Some(Value::Object(i)) = d.get("ifb") {
        let n = i.get("n").and_then(Value::as_u64).filter(|n| (1..=IFBS as u64).contains(n)).ok_or(format!("ifb.n must be 1 … {IFBS}"))? as usize - 1;
        let input = |v: &Value| -> Result<String, String> {
            let s = v.as_str().unwrap_or_default().trim().to_ascii_uppercase();
            if ifb_input_ok(&s) { Ok(s) } else { Err(format!("an IFB input is TB1 … TB4, PARTY or a source ({}), or empty", SOURCES.join(", "))) }
        };
        if let Some(Value::Array(o)) = i.get("order") {
            let mut order: [String; IFB_ORDER] = Default::default();
            for (j, v) in o.iter().take(IFB_ORDER).enumerate() {
                order[j] = input(v)?;
            }
            g.ifb[n].order = order;
        }
        if let Some(v) = i.get("input") {
            let j = i.get("slot").and_then(Value::as_u64).filter(|j| (1..=IFB_ORDER as u64).contains(j)).ok_or(format!("ifb.slot must be 1 … {IFB_ORDER}"))? as usize - 1;
            g.ifb[n].order[j] = input(v)?;
        }
        if let Some(v) = i.get("bus") {
            g.ifb[n].order[0] = input(v)?;
        }
        if let Some(v) = i.get("depth_db") {
            g.ifb[n].depth_db = f(v, -40.0, 0.0, "depth_db")?;
        }
    }
    if let Some(Value::Object(t)) = d.get("stn") {
        let n = t.get("n").and_then(Value::as_u64).filter(|n| (1..=LINES as u64).contains(n)).ok_or(format!("stn.n must be 1 … {LINES}"))? as usize - 1;
        let st = &mut g.stn[n];
        if let Some(v) = t.get("mic") { st.mic = wbs_pyshim::truthy(v); }
        if let Some(v) = t.get("talkback") { st.talkback = wbs_pyshim::truthy(v); }
        if let Some(v) = t.get("spk_db") { st.spk_db = f(v, -60.0, 10.0, "spk_db")?; }
        if let Some(v) = t.get("hs_l_db") { st.hs_l_db = f(v, -60.0, 10.0, "hs_l_db")?; }
        if let Some(v) = t.get("hs_r_db") { st.hs_r_db = f(v, -60.0, 10.0, "hs_r_db")?; }
    }
    let v = g.json();
    drop(g);
    save();
    Ok(v)
}

/// One receiver: its reader (mono: the mean of its first two channels) and where it has been read to.
#[derive(Default)]
struct In {
    src: String,
    r: Option<Reader>,
    cursor: usize,
    /// a sound card input (`hw:<source>`): what parec has captured, mono, not yet taken
    hw: Option<Hw>,
}

/// A sound card input captured by parec (user, 2026-12-06: "it could be the windows sound card … or anything as a tx
/// input"): mono (the mean of two channels) at 48 kHz into a short queue the engine takes from.
struct Hw {
    q: Arc<Mutex<std::collections::VecDeque<f64>>>,
    child: std::process::Child,
}

impl Drop for Hw {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Hw {
    fn open(source: &str) -> Option<Hw> {
        use std::io::Read;
        let mut child = std::process::Command::new("parec")
            .args([format!("--device={source}"), "--format=s16le".into(), "--rate=48000".into(), "--channels=2".into(), "--latency-msec=20".into()])
            .stdin(std::process::Stdio::null()).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::null())
            .spawn().ok()?;
        let mut out = child.stdout.take()?;
        let q: Arc<Mutex<std::collections::VecDeque<f64>>> = Arc::default();
        let w = q.clone();
        std::thread::Builder::new().name("coms-hw".into()).spawn(move || {
            let mut buf = [0u8; 1024];
            while out.read_exact(&mut buf).is_ok() {
                let mut q = lock(&w);
                for f in buf.chunks_exact(4) {
                    let l = i16::from_le_bytes([f[0], f[1]]) as f64 / 32768.0;
                    let r = i16::from_le_bytes([f[2], f[3]]) as f64 / 32768.0;
                    q.push_back((l + r) * 0.5);
                }
                // never more than 100 ms behind
                let over = q.len().saturating_sub(RATE as usize / 10);
                q.drain(..over);
            }
        }).ok()?;
        Some(Hw { q, child })
    }
}

/// The sound card inputs this machine has (PipeWire / PulseAudio sources that are not monitors or the TAP's own),
/// as receiver values `hw:<name>` with their descriptions.
pub fn hw_inputs() -> Vec<Value> {
    static CACHE: OnceLock<Mutex<(Instant, Vec<Value>)>> = OnceLock::new();
    let c = CACHE.get_or_init(|| Mutex::new((Instant::now() - Duration::from_secs(60), Vec::new())));
    let mut c = lock(c);
    if c.0.elapsed() < Duration::from_secs(5) {
        return c.1.clone();
    }
    let out = std::process::Command::new("pactl").args(["-f", "json", "list", "sources"]).output().ok();
    let list: Vec<Value> = out.and_then(|o| serde_json::from_slice(&o.stdout).ok()).unwrap_or_default();
    c.1 = list.iter().filter_map(|s| {
        let n = s.get("name")?.as_str()?;
        if n.ends_with(".monitor") || n.starts_with("wbs_") { return None; }
        let d = s.get("description").and_then(Value::as_str).unwrap_or(n);
        Some(json!({"id": format!("hw:{n}"), "label": d}))
    }).collect();
    c.0 = Instant::now();
    c.1.clone()
}

impl In {
    /// `n` samples, as many as it has (the rest silence); two channels kept apart when `stereo`.
    fn take(&mut self, n: usize, stereo: bool) -> [Vec<f64>; 2] {
        let mut out = [vec![0.0; n], vec![0.0; n]];
        if let Some(h) = &self.hw {
            let mut q = lock(&h.q);
            let a = q.len().min(n);
            for (i, v) in q.drain(..a).enumerate() {
                out[0][i] = v;
                out[1][i] = v;
            }
            return out;
        }
        let Some(r) = &self.r else { return out };
        let Some(head) = r.head() else {
            self.r = None;
            return out;
        };
        let len = r.len().max(1);
        let mut a = (head + len - self.cursor) % len;
        if a > MAX_BLOCK {
            self.cursor = (head + len - MAX_BLOCK) % len;
            a = MAX_BLOCK;
        }
        let a = a.min(n);
        if a == 0 {
            return out;
        }
        let c = r.read(self.cursor, a);
        self.cursor = (self.cursor + a) % len;
        let ch = c.len();
        for i in 0..a {
            let l = c.first().and_then(|v| v.get(i)).copied().unwrap_or(0.0) as f64;
            let rr = if ch > 1 { c[1].get(i).copied().unwrap_or(0.0) as f64 } else { l };
            if stereo {
                out[0][i] = l;
                out[1][i] = rr;
            } else {
                out[0][i] = (l + rr) * 0.5;
            }
        }
        out
    }
}

/// A turret's chain coming back: the M466's output (its last place), read while it moves.
struct Ret {
    src: String,
    r: Option<Reader>,
    cursor: usize,
    /// the head last seen, and when it last moved
    head: Option<usize>,
    moved: Instant,
}

impl Ret {
    fn new(src: String) -> Ret {
        Ret { src, r: None, cursor: 0, head: None, moved: Instant::now() }
    }
    /// The engine made this flow again (a rack module's output rebuilt): ours is the old one, let go of unread (reading
    /// a closed flow re-creates its files at the old size under the new writer).
    fn replaced(&self) -> bool {
        match &self.r {
            Some(Reader::Own(f)) => engine().flow(&self.src).is_none_or(|g| !Arc::ptr_eq(&g, f)),
            _ => false,
        }
    }
    /// Open and moving in the last 300 ms (a module that stopped is not waited for: the mic goes dry).
    fn alive(&mut self) -> bool {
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
    /// Up to `n` samples (mono: its first channel), the rest silence; None when it has none.
    fn take(&mut self, n: usize) -> Option<Vec<f64>> {
        if self.replaced() {
            self.r = None;
        }
        let r = self.r.as_ref()?;
        let Some(head) = r.head() else {
            self.r = None;
            return None;
        };
        let len = r.len().max(1);
        let mut a = (head + len - self.cursor) % len;
        if a > MAX_BLOCK {
            self.cursor = (head + len - MAX_BLOCK) % len;
            a = MAX_BLOCK;
        }
        let a = a.min(n);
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

/// The turrets' chains wired (user, 2026-12-10: "each turret needs this rack setup"): each module of each chain pointed
/// at its place's source over the racks' own API, unless it already receives something (a user's own pick stays).
fn wire_chains() {
    for n in 1..=LINES {
        for k in 0..CHAIN.len() {
            let id = chain_module(n, k);
            if rack_source(&id).is_some_and(|s| !s.is_empty()) {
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

/// The source a rack module has now (None: no such module yet).
fn rack_source(id: &str) -> Option<String> {
    let Some(Ok(wbs_plugin::reply::Reply::Json(_, body))) = wbs_plugin::route_get("/api/racks", "") else { return None };
    let v: Value = serde_json::from_slice(&body).ok()?;
    v.pointer(&format!("/racks/{}/source", id.replace('~', "~0").replace('/', "~1"))).and_then(Value::as_str).map(str::to_string)
}

fn open(id: &str, label: &str, ch: usize) -> Arc<MxlFlow> {
    let e = engine();
    let f = Arc::new(MxlFlow::new(&e.shm_base_dir(), &e.domain_id(), &flow_id(id), label, RATE, ch, RATE as usize * RING_S, 256, "rack"));
    wbs_mxl::register_flow(f.clone());
    f
}

/// The engine: started once; clocked by this machine at 48 kHz.
pub fn start() {
    restore();
    std::thread::Builder::new().name("coms".into()).spawn(worker).ok();
    // the turrets' chains wired once the racks are up and the mic sends are made
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(2));
        wire_chains();
    });
}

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
    // each announcer's voice on its own (user, 2026-12-06: "all the announcers should feed this by default", the P160's
    // POD16s, P160.WBSps.ca/rust start): its own receive (stn<n>) while MIC ON is latched or TALKBACK held, wbs-coms-mic1 … 8
    let mic_out: Vec<Arc<MxlFlow>> = (1..=LINES).map(|i| open(&format!("mic{i}"), &format!("M7886 Announcer {i} Mic"), 1)).collect();
    // each turret's raw mic out to its chain (EQ → COMP → GATE), and the chain's end read back
    let chain_send: Vec<Arc<MxlFlow>> = (1..=LINES).map(|i| open(&format!("stnin{i}"), &format!("M7886 Announcer {i} Mic Send"), 1)).collect();
    let mut chain_ret: Vec<Ret> = (1..=LINES).map(|i| Ret::new(rack_out(&chain_module(i, CHAIN.len() - 1)))).collect();
    wbs_log::info("coms", "COMS: talk buses, lines, party bus and IFBs transmitting");
    let mut ins: BTreeMap<&str, In> = RX.iter().map(|k| (*k, In::default())).collect();
    // the router's transmitters: always listened to (a missing one is silence, not an error)
    let mut rtr: Vec<In> = ROUTER.iter().map(|(_, f)| In { src: f.to_string(), ..In::default() }).collect();
    let mut clock = Instant::now();
    let mut tries = Instant::now() - Duration::from_secs(10);
    let (mut env, mut phase) = (0.0f64, 0.0f64);
    let (atk, rel) = (1.0 - (-1.0 / (0.001 * RATE as f64)).exp(), 1.0 - (-1.0 / (1.0 * RATE as f64)).exp());
    loop {
        std::thread::sleep(Duration::from_millis(5));
        // asleep (#36: nothing wants the Tap): wait here, then start from now, every receiver at its head
        if wbs_rackio::demand::wait_awake() {
            clock = Instant::now();
            for i in ins.values_mut().chain(rtr.iter_mut()) {
                if let Some(r) = &i.r {
                    i.cursor = r.head().unwrap_or(i.cursor);
                }
            }
        }
        // (re)open the receivers as they are set, every second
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
                for i in rtr.iter_mut().filter(|i| i.r.is_none()) {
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
        // each panel's own receive, LINE1 … 8, PNL1 … 8, STN1 … 8 (SOURCES' order)
        let mut panels: Vec<Vec<f64>> = KINDS.iter().flat_map(|k| (1..=LINES).map(move |i| format!("{}{i}", k.to_ascii_lowercase())))
            .map(|k| { let [m, _] = take(&k, false); m }).collect();
        let ifb_pgm: Vec<[Vec<f64>; 2]> = (1..=IFBS).map(|i| take(&format!("ifb{i}"), true)).collect();
        let rets: Vec<[Vec<f64>; 2]> = (1..=IFBS).map(|i| take(&format!("ret{i}"), false)).collect();
        // each line's and panel's own CUE input, by its destination
        let cue_in: BTreeMap<&str, Vec<f64>> = DESTS.iter().filter_map(|d| cue_slot(d).map(|c| (*d, { let [m, _] = take(&c, false); m }))).collect();
        let routed: Vec<Vec<f64>> = rtr.iter_mut().map(|i| { let [m, _] = i.take(n, false); m }).collect();

        // each turret's mic out to its chain raw, and back through it when the chain runs (else dry)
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
        for (t, on) in g.stn.iter_mut().zip(live) {
            t.chain_live = on;
        }
        // each turret's mic: its own receive heard only while MIC ON is latched or TALKBACK held
        for (l, t) in panels[2 * LINES..].iter_mut().zip(g.stn.iter()) {
            if !t.open() { l.fill(0.0); }
        }
        for (o, l) in mic_out.iter().zip(panels[2 * LINES..].iter()) {
            wbs_mxl::write_planar(o, std::slice::from_ref(l));
        }
        // the M451: the talking mics, the compressor, the level, the slate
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
        // a line's or panel's own CUE input, when it has one, in place of PROGRAM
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
        // each turret hears its own STN n mix: the speaker and the headset sides at their levels
        for (i, o) in stn_out.iter().enumerate() {
            let line = &mix[DESTS[DESTS.iter().position(|d| *d == "STN1").unwrap() + i]];
            let t = g.stn[i];
            let out: Vec<Vec<f64>> = [t.spk_db, t.hs_l_db, t.hs_r_db].iter().map(|db| { let k = lin(*db); line.iter().map(|v| v * k).collect() }).collect();
            g.stn[i].peak = out.iter().map(|c| peak(c)).fold(0.0, f64::max);
            wbs_mxl::write_planar(o, &out);
        }
        // the IFBs: each input of the order a gate, open while it talks; the first open one is heard over the
        // program, which is lowered while any is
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
            // the matrix's own crosspoints into this IFB: always heard, the program ducked while they talk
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

/// A block's loudest sample (linear).
fn peak(v: &[f64]) -> f64 {
    v.iter().fold(0.0f64, |m, x| m.max(x.abs()))
}

/// One block of the matrix: every destination the sum of its made crosspoints, each at its send level (a line's or a
/// panel's PROGRAM its own CUE input when `cues` has one); then the party line: every LINE, PNL and STN on it hears
/// the party less its own voice (mix-minus).
fn mix_block(g: &Coms, src: &BTreeMap<&str, &Vec<f64>>, cues: &BTreeMap<&str, &Vec<f64>>, n: usize) -> BTreeMap<&'static str, Vec<f64>> {
    let mut mix: BTreeMap<&'static str, Vec<f64>> = DESTS.iter().map(|d| (*d, vec![0.0; n])).collect();
    // only the made crosspoints (most of the 32 × 57 are off)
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

fn file() -> PathBuf {
    wbs_log::log_path().with_file_name("coms.json")
}

fn save() {
    if cfg!(test) {
        return; // the tests leave the saved rack alone
    }
    let g = lock(state());
    let xp: Map<String, Value> = g.xp.iter().map(|((s, d), x)| (format!("{s}>{d}"), json!({"on": x.on, "db": x.db}))).collect();
    let v = json!({
        "layout": LAYOUT,
        "rx": g.rx, "threshold_db": g.threshold_db, "level_db": g.level_db, "xp": xp,
        "ifb": g.ifb.iter().map(|f| json!({"order": f.order, "depth_db": f.depth_db})).collect::<Vec<_>>(),
        "stn": g.stn.iter().map(|t| json!({"mic": t.mic, "spk_db": t.spk_db, "hs_l_db": t.hs_l_db, "hs_r_db": t.hs_r_db})).collect::<Vec<_>>(),
    });
    drop(g);
    if let Err(e) = std::fs::write(file(), serde_json::to_string_pretty(&v).unwrap_or_default()) {
        wbs_log::warn("coms", &format!("could not save {}: {e}", file().display()));
    }
}

fn restore() {
    let Ok(text) = std::fs::read_to_string(file()) else { return };
    let Ok(v) = serde_json::from_str::<Value>(&text) else { return };
    load(&mut lock(state()), &v);
}

/// A saved rack into the engine. A save from before every panel was its own endpoint (no "layout": 2; the turret
/// was LINE n's far end, its mic the line's receive and it heard the line's transmit): each turret's mic is its
/// line's receiver again (wbs-coms-mic<n> carries the same voice) and it hears what its line heard (each X>LINE n
/// crosspoint made X>STN n too). The panels (PNL n) start fresh.
fn load(g: &mut Coms, v: &Value) {
    if let Some(Value::Object(rx)) = v.get("rx") {
        for (k, f) in rx {
            if RX.contains(&k.as_str()) {
                g.rx.insert(k.clone(), f.as_str().unwrap_or_default().to_string());
            }
        }
    }
    if let Some(t) = v.get("threshold_db").and_then(Value::as_f64) { g.threshold_db = t.clamp(-40.0, 0.0); }
    if let Some(t) = v.get("level_db").and_then(Value::as_f64) { g.level_db = t.clamp(-20.0, 10.0); }
    if let Some(Value::Object(xp)) = v.get("xp") {
        for (k, x) in xp {
            let Some((s, d)) = k.split_once('>') else { continue };
            if SOURCES.contains(&s) && DESTS.contains(&d) {
                let on = x.get("on").and_then(Value::as_bool).unwrap_or(false);
                let db = x.get("db").and_then(Value::as_f64).unwrap_or(0.0).clamp(-60.0, 10.0);
                g.xp.insert((s.into(), d.into()), Xp { on, db });
            }
        }
    }
    if let Some(Value::Array(ifb)) = v.get("ifb") {
        for (i, f) in ifb.iter().take(IFBS).enumerate() {
            if let Some(Value::Array(o)) = f.get("order") {
                for (j, v) in o.iter().take(IFB_ORDER).enumerate() {
                    let s = v.as_str().unwrap_or_default().to_string();
                    if ifb_input_ok(&s) { g.ifb[i].order[j] = s; }
                }
            } else if let Some(b) = f.get("bus").and_then(Value::as_str).filter(|b| ifb_input_ok(b)) {
                g.ifb[i].order = ifb_default(b);
            }
            if let Some(d) = f.get("depth_db").and_then(Value::as_f64) { g.ifb[i].depth_db = d.clamp(-40.0, 0.0); }
        }
    }
    if let Some(Value::Array(st)) = v.get("stn") {
        for (i, t) in st.iter().take(LINES).enumerate() {
            let s = &mut g.stn[i];
            if let Some(b) = t.get("mic").and_then(Value::as_bool) { s.mic = b; }
            for (k, x) in [("spk_db", &mut s.spk_db), ("hs_l_db", &mut s.hs_l_db), ("hs_r_db", &mut s.hs_r_db)] {
                if let Some(d) = t.get(k).and_then(Value::as_f64) { *x = d.clamp(-60.0, 10.0); }
            }
        }
    }
    if v.get("layout").and_then(Value::as_u64).unwrap_or(1) < LAYOUT {
        for i in 1..=LINES {
            let (line, stn) = (format!("LINE{i}"), format!("STN{i}"));
            if let Some(f) = g.rx.get(&format!("line{i}")).filter(|f| !f.is_empty()).cloned() {
                g.rx.entry(format!("stn{i}")).or_insert(f);
            }
            let heard: Vec<(String, Xp)> = g.xp.iter().filter(|((s, d), x)| *d == line && x.on && *s != stn).map(|((s, _), x)| (s.clone(), *x)).collect();
            for (s, x) in heard {
                g.xp.entry((s, stn.clone())).or_insert(x);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crosspoints_and_keys() {
        let mut d = Map::new();
        d.insert("xp".into(), json!({"src": "talk", "dst": "tb3", "on": true, "db": -6}));
        let v = post(&d).unwrap();
        assert_eq!(v["xp"]["TALK>TB3"], json!({"on": true, "db": -6.0}));
        let mut d = Map::new();
        d.insert("all".into(), json!(true));
        let v = post(&d).unwrap();
        for t in ["TB1", "TB2", "TB3", "TB4", "PARTY"] {
            assert_eq!(v["xp"][format!("TALK>{t}")]["on"], json!(true));
        }
        let mut d = Map::new();
        d.insert("xp".into(), json!({"src": "LINE1", "dst": "LINE1", "on": true}));
        assert!(post(&d).is_err(), "a line cannot feed itself");
        let mut d = Map::new();
        d.insert("xp".into(), json!({"src": "LINE8", "dst": "PARTY", "on": true}));
        assert_eq!(post(&d).unwrap()["xp"]["LINE8>PARTY"]["on"], json!(true), "eight coms lines");
        let mut d = Map::new();
        d.insert("rx".into(), json!({"op": "wbs-coms-tb1"}));
        assert!(post(&d).is_err(), "no feedback through a COMS output");
    }

    #[test]
    fn ifb_interrupt_order() {
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 2, "order": ["line3", "TB1", "", "PARTY", "MXL67-2"]}));
        let v = post(&d).unwrap();
        assert_eq!(v["ifb"][1]["order"], json!(["LINE3", "TB1", "", "PARTY", "MXL67-2"]));
        assert_eq!(v["ifb"][1]["bus"], json!("LINE3"), "bus is the first of the order");
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 2, "slot": 3, "input": "TB4"}));
        assert_eq!(post(&d).unwrap()["ifb"][1]["order"][2], json!("TB4"));
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 2, "slot": 6, "input": "TB4"}));
        assert!(post(&d).is_err(), "five inputs");
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 1, "slot": 1, "input": "nowhere"}));
        assert!(post(&d).is_err(), "only buses and sources");
        assert_eq!(ifb_default("TB2"), ["TB2", "TB1", "TB3", "TB4", "PARTY"].map(String::from));
    }

    #[test]
    fn devices_master_lines_panels_turrets_ifbs_matrix() {
        let d = devices_of(&Coms::new());
        let ids: Vec<&str> = d.iter().map(|x| x.id.as_str()).collect();
        let mut want = vec!["m451".to_string()];
        for k in ["line", "pnl", "stn", "ifb"] {
            want.extend((1..=8).map(|n| format!("{k}{n}")));
        }
        want.push("matrix".into());
        assert_eq!(ids, want);
        let kind = |id: &str| d.iter().find(|x| x.id == id).unwrap().kind.clone();
        assert_eq!([kind("m451"), kind("line3"), kind("ifb8"), kind("matrix")], ["intercom-master", "intercom-line", "ifb", "matrix"]);
        assert_eq!(d[1].writes, ["wbs-coms-line1"]);
    }

    #[test]
    fn eight_ifbs_each_with_a_return() {
        let v = lock(state()).json();
        assert_eq!(v["ifb"].as_array().unwrap().len(), IFBS);
        assert_eq!(v["ifb"][7]["flow"], json!(flow_id("ifb8")));
        assert_eq!(v["ifb"][4]["order"][0], json!("TB1"), "IFB 5 starts on TB1 again");
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 8, "depth_db": -12}));
        assert_eq!(post(&d).unwrap()["ifb"][7]["depth_db"], json!(-12.0));
        let mut d = Map::new();
        d.insert("ifb".into(), json!({"n": 9, "depth_db": -12}));
        assert!(post(&d).is_err(), "eight IFBs");
        let mut d = Map::new();
        d.insert("rx".into(), json!({"ret3": "wbs-flow-ref-tone"}));
        assert_eq!(post(&d).unwrap()["ifb"][2]["ret"], json!("wbs-flow-ref-tone"), "IFB 3's return");
    }

    #[test]
    fn m7880_station() {
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 5, "mic": false, "spk_db": -6, "hs_l_db": 20}));
        let v = post(&d).unwrap();
        let t = &v["stn"][4];
        assert_eq!((t["mic"].clone(), t["open"].clone()), (json!(false), json!(false)), "MIC OFF shuts the line's mic");
        assert_eq!(t["hs_l_db"], json!(10.0), "levels top out at +10");
        assert_eq!(t["flow"], json!("wbs-coms-stn5"));
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 5, "talkback": true}));
        assert_eq!(post(&d).unwrap()["stn"][4]["open"], json!(true), "TALKBACK holds it open");
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 9}));
        assert!(post(&d).is_err(), "eight stations");
    }

    #[test]
    fn every_panel_its_own_endpoint() {
        // three kinds × eight, each a row and a column
        for k in ["LINE", "PNL", "STN"] {
            for n in 1..=8 {
                let e = format!("{k}{n}");
                assert!(SOURCES.contains(&e.as_str()) && DESTS.contains(&e.as_str()), "{e} a source and a destination");
                assert!(RX.contains(&e.to_ascii_lowercase().as_str()), "{e} its own receiver");
                assert_eq!(panel(&e), Some((k, n)));
            }
        }
        assert_eq!(panel("PNL9"), None);
        assert!(RX.contains(&"pnlcue8") && cue_slot("PNL8").as_deref() == Some("pnlcue8") && cue_slot("STN1").is_none());
        let mut d = Map::new();
        d.insert("xp".into(), json!({"src": "pnl2", "dst": "stn7", "on": true, "db": -3}));
        let v = post(&d).unwrap();
        assert_eq!(v["xp"]["PNL2>STN7"], json!({"on": true, "db": -3.0}), "a panel talks to a turret");
        assert_eq!(v["flows"]["PNL2"], json!("wbs-coms-pnl2"));
        assert_eq!(v["flows"]["STN7"], json!("wbs-coms-stn7"), "a turret's column is its 3-ch flow");
        assert_eq!(v["stn"][6]["mic_flow"], json!("wbs-coms-mic7"));
        let mut d = Map::new();
        d.insert("xp".into(), json!({"src": "STN3", "dst": "STN3", "on": true}));
        assert!(post(&d).is_err(), "a turret cannot feed itself");
        let mut d = Map::new();
        d.insert("rx".into(), json!({"stn4": "wbs-flow-ref-tone", "pnl4": "wbs-flow-ref-tone-low"}));
        let v = post(&d).unwrap();
        assert_eq!((v["rx"]["stn4"]["flow"].clone(), v["rx"]["pnl4"]["flow"].clone()), (json!("wbs-flow-ref-tone"), json!("wbs-flow-ref-tone-low")));
        assert_eq!(v["stn"][3]["rx"], json!("wbs-flow-ref-tone"));
    }

    #[test]
    fn mix_minus_for_every_kind_and_own_cues() {
        let mut g = Coms::new();
        let on = |db| Xp { on: true, db };
        for e in ["LINE1", "PNL1", "STN1"] {
            g.xp.insert((e.into(), "PARTY".into()), on(0.0));
        }
        g.xp.insert(("PROGRAM".into(), "PNL2".into()), on(0.0));
        g.xp.insert(("PROGRAM".into(), "LINE2".into()), on(0.0));
        g.xp.insert(("PNL3".into(), "STN3".into()), on(-6.0));
        let n = 4;
        let sig = |v: f64| vec![v; n];
        let (a, b, c, z, p, pc, t) = (sig(0.1), sig(0.2), sig(0.4), sig(0.0), sig(0.5), sig(0.05), sig(0.3));
        let mut src: BTreeMap<&str, &Vec<f64>> = SOURCES.iter().map(|s| (*s, &z)).collect();
        src.insert("LINE1", &a);
        src.insert("PNL1", &b);
        src.insert("STN1", &c);
        src.insert("PROGRAM", &p);
        src.insert("PNL3", &t);
        let cues: BTreeMap<&str, &Vec<f64>> = [("PNL2", &pc)].into_iter().collect();
        let m = mix_block(&g, &src, &cues, n);
        let close = |x: f64, y: f64| (x - y).abs() < 1e-9;
        assert!(close(m["PARTY"][0], 0.7));
        assert!(close(m["LINE1"][0], 0.6) && close(m["PNL1"][0], 0.5) && close(m["STN1"][0], 0.3), "each hears the party less its own voice");
        assert!(close(m["PNL2"][0], 0.05), "a panel's own CUE input in place of PROGRAM");
        assert!(close(m["LINE2"][0], 0.5), "no CUE input: PROGRAM");
        assert!(close(m["STN3"][0], 0.3 * lin(-6.0)), "a panel into a turret at its level");
        assert!(close(m["LINE3"][0], 0.0), "LINE 3 is not PNL 3's or STN 3's");
    }

    #[test]
    fn each_turret_has_its_chain() {
        assert_eq!((chain_module(1, 0), chain_module(1, 1), chain_module(1, 2)), ("M467.41".into(), "M462B.41".into(), "M466.41".into()));
        assert_eq!(chain_module(8, 2), "M466.48");
        assert_eq!(chain_source(3, 0), "wbs-coms-stnin3", "the gate takes the turret's mic send");
        assert_eq!(chain_source(3, 1), "wbs-rack-m467-43", "the EQ the gate's output");
        assert_eq!(chain_source(3, 2), "wbs-rack-m462b-43", "the compressor the EQ's");
        let v = status();
        assert_eq!(v["stn"][2]["chain"], json!(["M467.43", "M462B.43", "M466.43"]));
        let mut d = Map::new();
        d.insert("rx".into(), json!({"stn3": "wbs-rack-m466-43"}));
        assert!(post(&d).is_err(), "a turret's mic never its own chain's output");
        d.insert("rx".into(), json!({"stn3": "wbs-rack-m467-44"}));
        assert!(post(&d).is_ok(), "another turret's chain is any flow");
        d.insert("rx".into(), json!({"stn3": ""}));
        post(&d).unwrap();
    }

    #[test]
    fn an_old_save_loads() {
        // before every panel was its own endpoint: the turret was LINE 2's far end
        let mut g = Coms::new();
        load(&mut g, &json!({
            "rx": {"line2": "wbs-flow-bit-spitter", "line3": ""},
            "xp": {"TALK>LINE2": {"on": true, "db": -4}, "PROGRAM>LINE2": {"on": false, "db": 0}, "LINE5>LINE2": {"on": true, "db": 0}},
            "stn": [{}, {"mic": false, "spk_db": -12}],
        }));
        assert_eq!(g.rx.get("stn2").map(String::as_str), Some("wbs-flow-bit-spitter"), "the turret's mic: its line's receiver");
        assert!(!g.rx.contains_key("stn3"), "an empty receiver not copied");
        assert!(g.xp("TALK", "STN2").on && g.xp("TALK", "STN2").db == -4.0, "it hears what its line heard");
        assert!(g.xp("LINE5", "STN2").on && !g.xp("PROGRAM", "STN2").on);
        assert!(g.xp("TALK", "LINE2").on, "the line keeps its own");
        assert!(!g.stn[1].mic && g.stn[1].spk_db == -12.0, "the turret's keys and levels kept");
        // a save of this layout is taken as it is
        let mut g = Coms::new();
        load(&mut g, &json!({"layout": LAYOUT, "rx": {"line2": "x"}, "xp": {"TALK>LINE2": {"on": true, "db": 0}}}));
        assert!(!g.rx.contains_key("stn2") && !g.xp("TALK", "STN2").on);
    }
}
