// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The COMS rack: the XTM's INTERCOM tab (crate `wbs-coms`, `/api/coms`).
//!
//! The user asked for it (user, 2026-12-04: "a whole rack called COMS … the M451, the talkback, the headphone
//! interrupt, the bus slating, the coms line, the transmit, the receiver, the party bus … like talk busses … an
//! operator mic … a push button that routes to all of them … these crosspoints and send levels should be
//! adjustable"). It started with four talk buses and four coms lines (user, 2026-12-04: "make it 8 coms lines").
//!
//! One engine runs at 48 kHz. Each module is a face on its crosspoints:
//! - M451 TALKBACK (Ward-Beck 1977): the OPERATOR and PRODUCER mics (MXL receivers). Each mic is heard only while its
//!   TALK key is down (the muting switches of the module). The sum goes through a 5:1 compressor above THRESHOLD (1
//!   ms attack, 1 s release, max. 30 dB), then LEVEL. SLATE adds the 25 Hz slating oscillator, 20 dB under nominal.
//!   Its keys are its crosspoints: TB 1 … 4, PARTY, ALL (each destination at once).
//! - M7887 LINE ×8 (after the M494, the remote line talkback / cue module): a coms line. It has its receiver (what comes back), TALK
//!   (the M451 down the line), CUE (PROGRAM down the line) and PARTY (the line joins the party bus and hears it,
//!   minus its own voice: mix-minus).
//! - IFB ×8 (user, 2026-12-08: "make 8 IFBs"): the headphone interrupt. A program receiver goes down by DEPTH while
//!   the selected bus talks, and the talk goes over it (down in 10 ms, back up in 0.5 s after the talk stops). Each
//!   IFB has a RETURN (user, 2026-12-08: "Each IFB needs a return"): a receiver, ret1 … ret8, the talkback of the
//!   talent, with a meter.
//! - MATRIX: each source × destination: on, and its send level (dB).
//! - M7886 ×8 (user, 2026-12-06: "this should be a turret as well … a rack of these in the intercoms"; "These are
//!   Announcer Turrets", "new number"): STN n, an announcer turret. MIC ON / OFF latches its mic (its own receiver,
//!   stn<n>) open or shut. TALKBACK holds the mic open while pressed. SPEAKER LEVEL and HEADSET L / R set what it
//!   hears (its own STN n mix) on a three-channel flow, wbs-coms-stn1 … (1 speaker, 2 headset L, 3 headset R). Its
//!   voice (gated by its MIC keys) goes on wbs-coms-mic1 …, the default inputs of the POD16s of the P160.
//! - M7880 ×8: PNL n, the wide line panel. It has its own receive (pnl<n>) and transmit (wbs-coms-pnl<n>), and the
//!   same keys as the M7887.
//!
//! Each panel is its own endpoint on the matrix (user, 2026-12-09: "the intercom matrix should be much larger", "the
//! announcer turrets and the panels and the intercoms are all different panels", "8 announce turrets, then 8 panels
//! then 8 module panels"). There are three kinds, eight of each. Each has its own row (what it says: its own receive)
//! and its own column (what it hears: its own transmit). They do not share LINE n:
//! - LINE n: the M7887 line module (receiver line<n>, CUE input cue<n>; it transmits wbs-coms-line<n>, "COMS Line n
//!   Transmit").
//! - PNL n: the M7880 wide line panel (receiver pnl<n>, CUE input pnlcue<n>; it transmits wbs-coms-pnl<n>, "COMS
//!   Panel n Transmit").
//! - STN n: the M7886 announcer turret (receiver stn<n>: its mic, gated by MIC ON / TALKBACK, also out alone on
//!   wbs-coms-mic<n>; it hears its own STN n mix on wbs-coms-stn<n>, 3 ch: speaker, headset L, headset R).
//!
//! Each turret's mic has its own processing (user, 2026-12-10: "Right beside each announcer turret I would like an EQ
//! and Compressor and GATE. So turret then channel of processing for the microphone"):
//! - The raw receive of STN n goes out on wbs-coms-stnin<n> ("M7886 Announcer n Mic Send"), through the racks'
//!   M467.<40+n> (gate) → M462B.<40+n> → M466.<40+n>.
//! - The source of each module is the output of the module before. The Tap wires them at the start over /api/racks,
//!   and never changes a source that a user picked.
//! - The output of the M466 (wbs-rack-m466-<40+n>) is the turret's mic from then on, gated by MIC ON / TALKBACK as
//!   before.
//! - While the chain does not run (no racks, a module stopped), the raw receive is heard: dry, never silent. The IN
//!   keys of the modules are the bypass.
//! - GET tells it for each turret: stn[i].chain (the three ids), stn[i].chain_live, and stn[i].program (its voice is
//!   on program over NDI: the Tap's tally program/wbs-coms-mic<n>; the M755 lights red, NDI.WBSps.ca#4).
//!
//! The mix-minus of the party line applies to each of them on PARTY. An old coms.json (before "layout": 2, when the
//! turret was the far end of LINE n) loads with the mic of each turret on the receiver of its line, and the turret
//! hears what its line heard.
//!
//! Sources: TALK, PROGRAM, LINE1 … 8, PNL1 … 8, STN1 … 8, MXL67-1 … 6 (the router). Destinations: TB1 … TB4
//! (wbs-coms-tb1 …), LINE1 … 8, PNL1 … 8, STN1 … 8, PARTY (wbs-coms-party), IFB1 … 8 (into the IFB, whose two-channel
//! flows are wbs-coms-ifb1 … 8), AUX1 … 4 (wbs-coms-aux1 …), ZONE1 … 16. Each is a mono MXL flow, except the IFBs and
//! the turrets.
//!
//! GET  /api/coms   everything: receivers, keys, crosspoints, levels, meters, the flows
//! POST /api/coms   {rx: {op|prod|program|line1…8|pnl1…8|stn1…8|ifb1…8|cue1…8|pnlcue1…8|ret1…8: flow}} ·
//! {op_talk|prod_talk|slate: bool} · {threshold_db: -40…0} · {level_db: -20…10} · {xp: {src, dst, on?, db?: -60…10}}
//! · {all: bool} · {ifb: {n: 1…8, order?: [5 inputs], slot?: 1…5, input?: TB1…TB4|PARTY|a source|"", depth_db?:
//! -40…0}} (bus?: the first of the order, as before) · {stn: {n: 1…8, mic?: bool, talkback?: bool, flick?: bool,
//! spk_db?|hs_l_db?|hs_r_db?: -60…10, dim_db?: -60…0}} · {ndi_line: {n: 1…4, on: bool, source?: NDI source}} (the
//! NDI LINE preset, ndi_line.rs: LINE n out on NDI TX n and its receiver NDI RX n, NDI.WBSps.ca#6)
//!
//! Each line, panel and turret has a backup leg (XTM.WBSps.ca#91): the WebRTC flow wbs-webrtc-<slot> (line1 … 8,
//! pnl1 … 8, stn1 … 8). The PCM receive is heard (A) until its write head is older than 20 ms; then the backup (B),
//! with a 5 ms crossfade, and A again after 2 s healthy. GET `ab` gives slot → "A" | "B" | "DEAD" for each panel with
//! a backup flow. With no backup flow nothing changes.
//!
//! The Tap keeps the settings in coms.json beside the log.
//!
//! Files: lib.rs (the names, the state, GET/POST, the devices), engine.rs (the 48 kHz engine and the mix), inputs.rs
//! (the receivers and the sound card inputs), failover.rs (the A/B select of each panel), endpoint.rs (the receive
//! of each line, panel and turret: a thread, or its own process in a split Tap), chain.rs (the turrets'
//! processing chains), store.rs (coms.json), turret.rs (a turret's output and its speaker dim), plugin.rs (the plugin for the Tap host),
//! types.rs (the typed GET reply; its JSON Schema is schema/coms.schema.json, the XTM makes the faces' TypeScript types
//! from it: XTM.WBSps.ca#22).
//!
//! Example: read and check a POST body, with no engine and no Tap.
//!
//! ```
//! use wbs_coms::{body, flow_id};
//!
//! let d = serde_json::json!({"xp": {"src": "TALK", "dst": "TB1", "on": true, "db": -6}});
//! let change = body::parse(d.as_object().unwrap()).unwrap();
//! let xp = change.xp.unwrap();
//! assert_eq!((xp.src.as_str(), xp.on, xp.db), ("TALK", Some(true), Some(-6.0)));
//! assert_eq!(flow_id(&xp.dst), "wbs-coms-tb1");
//!
//! let bad = serde_json::json!({"xp": {"src": "TALK", "dst": "NOWHERE"}});
//! assert!(body::parse(bad.as_object().unwrap()).is_err());
//! ```

mod chain;
mod endpoint;
mod engine;
mod failover;
mod inputs;
mod ndi_line;
mod plugin;
mod store;
mod talk;
mod turret;
pub mod types;
#[cfg(test)]
mod api_tests;
pub mod body;
pub use chain::{chain_module, chain_source, rack_out, CHAIN};
pub use endpoint::{rx_flow, run as run_endpoint, ENDPOINT_KINDS};
pub use engine::start;
pub use inputs::hw_inputs;
pub use plugin::plug;
use store::save;

use wbs_rackio::lock;
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;
use std::sync::{Mutex, OnceLock};

/// The sample rate of the engine and of each flow, in Hz. Why: all COMS flows run at 48 kHz.
pub const RATE: u32 = 48000;
/// The three kinds of panel, eight of each: the M7887 lines, the M7880 panels, the M7886 turrets.
///
/// Why: each panel has its own row and column (user, 2026-12-09: "8 announce turrets, then 8 panels then 8 module
/// panels").
pub const KINDS: [&str; 3] = ["LINE", "PNL", "STN"];
/// The sources of the matrix (the rows): TALK, PROGRAM, each panel, and the router's transmitters. Why: the
/// crosspoints and the face list them in this order.
pub const SOURCES: [&str; 40] = ["TALK", "PROGRAM",
    "LINE1", "LINE2", "LINE3", "LINE4", "LINE5", "LINE6", "LINE7", "LINE8",
    "PNL1", "PNL2", "PNL3", "PNL4", "PNL5", "PNL6", "PNL7", "PNL8",
    "STN1", "STN2", "STN3", "STN4", "STN5", "STN6", "STN7", "STN8",
    "MXL67-1", "MXL67-2", "MXL67-3", "MXL67-4", "MXL67-5", "MXL67-6",
    "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"];
/// Gives the kind and the number of a panel endpoint (LINE n, PNL n, STN n). Why: the engine and the signal path
/// treat the panels as one group.
pub fn panel(s: &str) -> Option<(&'static str, usize)> {
    KINDS.iter().find_map(|k| s.strip_prefix(k).and_then(|n| n.parse::<usize>().ok()).filter(|n| (1..=LINES).contains(n)).map(|n| (*k, n)))
}
/// The router's transmitters, which are sources on the matrix too, with the flows that they write.
///
/// Why: the user asked for it (user, 2026-12-04: "a matrix that matches and includes the router"). These are the Web
/// Router's MXL67 columns.
///
/// Then the console's eight AUX buses, A1 … A8 (Faders.WBSps.ca's on-demand wbs-faders-a<n>; user, 2026-12-17: "we need
/// to pre-route the aux to the announcers", "8 auxiliaries"): A n is on STN n from the start (Coms::new).
pub const ROUTER: [(&str, &str); 14] = [
    ("MXL67-1", "wbs-flow-master-stereo"), ("MXL67-2", "wbs-flow-ref-tone"), ("MXL67-3", "wbs-flow-ref-tone-low"),
    ("MXL67-4", "wbs-flow-bit-spitter"), ("MXL67-5", "wbs-network-ams81"), ("MXL67-6", "wbs-moip-ams81"),
    ("A1", "wbs-faders-a1"), ("A2", "wbs-faders-a2"), ("A3", "wbs-faders-a3"), ("A4", "wbs-faders-a4"),
    ("A5", "wbs-faders-a5"), ("A6", "wbs-faders-a6"), ("A7", "wbs-faders-a7"), ("A8", "wbs-faders-a8"),
];
/// The destinations of the matrix (the columns): the talk buses, each panel, PARTY, the eight IFBs, AUX 1 … 4 and
/// ZONE 1 … 16.
///
/// Why: the user asked for IFBs and AUX on the matrix (user, 2026-12-09: "none of those show up on the matrix", "talk
/// to the AUX busses from the matrix"). A crosspoint into an IFB is heard over its program, which goes down. AUX n
/// (wbs-coms-aux<n>) goes into the AUX before its M479 (Faders.WBSps.ca).
pub const DESTS: [&str; 57] = ["TB1", "TB2", "TB3", "TB4",
    "LINE1", "LINE2", "LINE3", "LINE4", "LINE5", "LINE6", "LINE7", "LINE8",
    "PNL1", "PNL2", "PNL3", "PNL4", "PNL5", "PNL6", "PNL7", "PNL8",
    "STN1", "STN2", "STN3", "STN4", "STN5", "STN6", "STN7", "STN8", "PARTY",
    "IFB1", "IFB2", "IFB3", "IFB4", "IFB5", "IFB6", "IFB7", "IFB8", "AUX1", "AUX2", "AUX3", "AUX4",
    // A key for each loudspeaker zone (user, 2026-12-10: "each outspeaker M495 needs a key on the intercom"). ZONE<n>
    // (wbs-coms-zone<n>) is the talkback of zone n on the PA of the place (PLACE.STAGE.WBSps.ca venues zones.rs).
    "ZONE1", "ZONE2", "ZONE3", "ZONE4", "ZONE5", "ZONE6", "ZONE7", "ZONE8",
    "ZONE9", "ZONE10", "ZONE11", "ZONE12", "ZONE13", "ZONE14", "ZONE15", "ZONE16"];
/// Tells if a destination has a mono flow of its own. The IFBs write the IFB's flow, and the turrets write the
/// three-channel wbs-coms-stn<n>. Why: the engine opens one flow for each other destination.
fn own_flow(d: &str) -> bool { !d.starts_with("IFB") && !d.starts_with("STN") }
/// The receivers: the two mics of the M451, the cue feed, each panel's own receive, the programs of the eight IFBs,
/// each panel's own CUE input, and each IFB's RETURN.
///
/// Why: a set CUE input is what that line's CUE sends in place of PROGRAM (user, 2026-12-06: "the CUE is the input
/// for this user's panel"); the panels have the same (pnlcue<n>). The RETURN is the talkback of the talent.
pub const RX: [&str; 59] = ["op", "prod", "program",
    "line1", "line2", "line3", "line4", "line5", "line6", "line7", "line8",
    "pnl1", "pnl2", "pnl3", "pnl4", "pnl5", "pnl6", "pnl7", "pnl8",
    "stn1", "stn2", "stn3", "stn4", "stn5", "stn6", "stn7", "stn8",
    "ifb1", "ifb2", "ifb3", "ifb4", "ifb5", "ifb6", "ifb7", "ifb8",
    "cue1", "cue2", "cue3", "cue4", "cue5", "cue6", "cue7", "cue8",
    "pnlcue1", "pnlcue2", "pnlcue3", "pnlcue4", "pnlcue5", "pnlcue6", "pnlcue7", "pnlcue8",
    "ret1", "ret2", "ret3", "ret4", "ret5", "ret6", "ret7", "ret8"];
/// Gives the CUE input of a panel (LINE n: cue<n>, PNL n: pnlcue<n>; the turrets have no CUE key). Why: the mix uses
/// it in place of PROGRAM.
fn cue_slot(d: &str) -> Option<String> {
    match panel(d)? {
        ("LINE", n) => Some(format!("cue{n}")),
        ("PNL", n) => Some(format!("pnlcue{n}")),
        _ => None,
    }
}
/// The number of IFBs (user, 2026-12-08: "make 8 IFBs"). Why: the arrays of the state have this size.
pub const IFBS: usize = 8;
/// The number of panels of each kind (8 lines, 8 panels, 8 turrets). Why: the arrays of the state have this size.
pub const LINES: usize = 8;
/// The frequency of the slating oscillator: 25 Hz. Why: the M451's SLATE.
const SLATE_HZ: f64 = 25.0;
/// The level of the slate: 20 dB under nominal (−18 dBFS), that is −38 dBFS. Why: the M451's SLATE.
const SLATE_DBFS: f64 = -38.0;
/// The level above which an IFB input counts as talk, in dBFS. Why: the gate of each interrupt input opens on it.
const IFB_KEY_DBFS: f64 = -40.0;
/// The time that an IFB gate stays open after the talk, in s. Why: the program comes back up 0.5 s after the talk
/// stops.
const IFB_HOLD_S: f64 = 0.5;
/// The number of inputs of an IFB's INTERRUPT ORDER: each input is a gate that is open while it carries talk, and the
/// first open one in the order is heard.
///
/// Why: the user asked for it (user, 2026-12-04: "this needs 5 inputs for interrupt order … this is a gate that
/// opens").
pub const IFB_ORDER: usize = 5;
/// The buses that an IFB input can take, besides the sources. Why: the default order and the face's list.
pub const IFB_BUSES: [&str; 5] = ["TB1", "TB2", "TB3", "TB4", "PARTY"];

/// Tells if a value can be an IFB input: empty, a talk bus, the party bus, or a source of the matrix. Why: POST and
/// load check it.
fn ifb_input_ok(s: &str) -> bool {
    s.is_empty() || IFB_BUSES.contains(&s) || SOURCES.contains(&s)
}
/// Gives an interrupt order: `first`, then the other buses. Why: a new IFB and an old save with a single "bus" get an
/// order.
fn ifb_default(first: &str) -> [String; IFB_ORDER] {
    let mut v: Vec<String> = vec![first.to_string()];
    v.extend(IFB_BUSES.iter().filter(|b| **b != first).map(|b| b.to_string()));
    std::array::from_fn(|i| v.get(i).cloned().unwrap_or_default())
}

/// One crosspoint: on, and its send level in dB. Why: the matrix keeps one for each source and destination that the
/// user touched.
#[derive(Clone, Copy)]
struct Xp {
    on: bool,
    db: f64,
}

/// An M7886 turret (STN n): its mic latched on (MIC ON / OFF), held open (TALKBACK), its three listening levels and
/// its speaker dim. Why: the engine gates the mic and sets the levels with it.
#[derive(Clone, Copy)]
struct Stn {
    mic: bool,
    talkback: bool,
    /// The FLICK of its M755 TALLY.
    flick: Flick,
    spk_db: f64,
    hs_l_db: f64,
    hs_r_db: f64,
    /// The depth of the speaker dim while the mic is open (-60 … 0 dB; COMS#3).
    dim_db: f64,
    /// The gain of the speaker dim now (linear, 1.0 = no dim). The engine ramps it (turret.rs).
    dim_gain: f64,
    peak: f64,
    /// True when the last block of its mic came through its chain (GATE → EQ → COMP), not dry.
    chain_live: bool,
}
/// The depth of a turret's speaker dim while its mic is open, by default (dB). Why: 20 dB down stops most loops, and
/// the talent still hears the line (as a console's mic-on dim; COMS#3).
const DIM_DB: f64 = -20.0;
/// The default turret: mic on, levels at 0 dB, speaker dim -20 dB. Why: a line that has no turret talks as it always did.
impl Default for Stn {
    fn default() -> Self {
        // The mic is on, so that a line that has no turret talks as it always did.
        Stn { mic: true, talkback: false, flick: Flick::default(), spk_db: 0.0, hs_l_db: 0.0, hs_r_db: 0.0, dim_db: DIM_DB, dim_gain: 1.0, peak: 0.0, chain_live: false }
    }
}
/// The FLICK key of an M755 TALLY: when it went down, and if it is held. Why: the lamp blinks on each console and each
/// window, not only where the key is (user, 2026-12-16: "the flick is local only").
#[derive(Clone, Copy, Default)]
struct Flick {
    since: Option<std::time::Instant>,
    held: bool,
}
impl Flick {
    /// The shortest flick: three blinks. Why: a short press still shows on each console, which asks ten times a second.
    const MIN: std::time::Duration = std::time::Duration::from_millis(900);
    /// The longest flick. Why: a window that closes with the key held must not leave the lamp blinking.
    const MAX: std::time::Duration = std::time::Duration::from_secs(30);
    /// Sets the key. A key that goes down again starts again. Why: a POST sends it.
    fn set(&mut self, on: bool) {
        if on {
            self.since = Some(std::time::Instant::now());
        }
        self.held = on;
    }
    /// Tells if the lamp blinks now. Why: GET /api/coms gives it.
    fn now(&self) -> bool {
        self.since.is_some_and(|t| t.elapsed() < if self.held { Self::MAX } else { Self::MIN })
    }
}
impl Stn {
    /// Tells if the mic is open (MIC ON latched or TALKBACK held). Why: the engine mutes a closed mic.
    fn open(&self) -> bool { self.mic || self.talkback }
}

/// One IFB: its interrupt order, its depth, the gates' hold times, the input that is heard and the program gain. Why:
/// the engine runs each IFB with it.
#[derive(Clone)]
struct Ifb {
    /// The interrupt order: five inputs. The first open gate is heard ("" = an empty slot).
    order: [String; IFB_ORDER],
    depth_db: f64,
    /// The hold of each gate (the samples that it stays open).
    hold: [f64; IFB_ORDER],
    /// The slot that is heard (0-based).
    live: Option<usize>,
    g: f64,
}

/// The whole state of the rack: receivers, keys, levels, crosspoints, IFBs, turrets, meters and errors. Why: the API
/// and the engine share it under one lock.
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
    /// The peaks of the last block (linear): sources, destinations and the IFBs.
    src_peak: BTreeMap<String, f64>,
    dst_peak: BTreeMap<String, f64>,
    ifb_peak: [f64; IFBS],
    /// The peak of the last block of each IFB's return (the talkback of the talent).
    ret_peak: [f64; IFBS],
    gr_db: f64,
    errors: Vec<String>,
    /// The error of each endpoint (a line's, panel's or turret's receiver), by slot (endpoint.rs).
    ep_errors: BTreeMap<String, String>,
    /// The A/B select of each panel that has a WebRTC backup leg (#91): slot → "A", "B" or "DEAD".
    ab: BTreeMap<String, &'static str>,
    dirty: bool,
}

/// Gives the state of the rack, made at the first call. Why: the API, the engine and the store use one state.
fn state() -> &'static Mutex<Coms> {
    static S: OnceLock<Mutex<Coms>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(Coms::new()))
}

impl Coms {
    /// Makes the default state. IFB n is interrupted first by TB n (TB 1 … 4, then again for 5 … 8). Why: the start
    /// state and the tests.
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
            // AUX n pre-routed to announcer n: A n on STN n at 0 dB (user, 2026-12-17: "pre-route the aux to the announcers")
            xp: (1..=LINES).map(|n| ((format!("A{n}"), format!("STN{n}")), Xp { on: true, db: 0.0 })).collect(),
            // IFB n is interrupted first by TB n (TB 1 … 4, then again for 5 … 8).
            ifb: std::array::from_fn(|i| Ifb { order: ifb_default(IFB_BUSES[i % 4]), ..ifb.clone() }),
            stn: [Stn::default(); LINES],
            src_peak: BTreeMap::new(),
            dst_peak: BTreeMap::new(),
            ifb_peak: [0.0; IFBS],
            ret_peak: [0.0; IFBS],
            gr_db: 0.0,
            errors: Vec::new(),
            ep_errors: BTreeMap::new(),
            ab: BTreeMap::new(),
            dirty: true,
        }
    }
}

/// Gives the MXL flow id of a COMS output (wbs-coms-<name>). Why: the engine, the devices and the face name the flows
/// the same way.
pub fn flow_id(dst: &str) -> String {
    format!("wbs-coms-{}", dst.to_ascii_lowercase())
}

/// Gives a linear peak in dBFS, to 0.1 dB (−120 for silence). Why: the meters in GET.
fn dbfs(v: f64) -> f64 {
    if v > 1e-6 { (20.0 * v.log10() * 10.0).round() / 10.0 } else { -120.0 }
}
/// Gives the linear gain of a level in dB. Why: the send levels and the depths are set in dB.
fn lin(db: f64) -> f64 {
    10f64.powf(db / 20.0)
}

impl Coms {
    /// Gives the crosspoint from `s` to `d` (off at 0 dB when not set). Why: most crosspoints are not stored.
    fn xp(&self, s: &str, d: &str) -> Xp {
        self.xp.get(&(s.to_string(), d.to_string())).copied().unwrap_or(Xp { on: false, db: 0.0 })
    }
    /// Gives the state as the typed GET reply (types.rs), with `out` (what is read outside the state). Why: the face
    /// draws the rack from it.
    fn reply(&self, out: &Outside) -> types::Coms {
        let strs = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        let xp = SOURCES
            .iter()
            .flat_map(|s| DESTS.iter().map(move |d| (*s, *d)))
            .map(|(s, d)| { let x = self.xp(s, d); (format!("{s}>{d}"), types::Xp { on: x.on, db: x.db }) })
            .collect();
        let rx = RX
            .iter()
            .map(|k| (k.to_string(), types::Receiver { flow: self.rx.get(*k).cloned().unwrap_or_default(), label: self.labels.get(*k).cloned().unwrap_or_default() }))
            .collect();
        let m = |p: &BTreeMap<String, f64>, keys: &[&str]| keys.iter().map(|k| (k.to_string(), dbfs(*p.get(*k).unwrap_or(&0.0)))).collect();
        let text = |v: &Value, k: &str| v.get(k).and_then(Value::as_str).unwrap_or_default().to_string();
        types::Coms {
            sources: strs(&SOURCES), dests: strs(&DESTS), rx_slots: strs(&RX),
            hw_inputs: out.hw.iter().map(|v| types::HwInput { id: text(v, "id"), label: text(v, "label") }).collect(),
            rx, op_talk: self.op_talk, prod_talk: self.prod_talk, slate: self.slate,
            threshold_db: self.threshold_db, level_db: self.level_db, gr_db: (self.gr_db * 10.0).round() / 10.0,
            xp,
            ifb_inputs: IFB_BUSES.iter().chain(SOURCES.iter()).map(|s| s.to_string()).collect(),
            ifb: self.ifb.iter().enumerate().map(|(i, f)| types::Ifb { n: i + 1, bus: f.order[0].clone(), order: f.order.to_vec(), depth_db: f.depth_db,
                open: f.hold.iter().map(|h| *h > 0.0).collect(), live: f.live.map(|j| j + 1), keyed: f.live.is_some(),
                flow: flow_id(&format!("ifb{}", i + 1)), dbfs: dbfs(self.ifb_peak[i]),
                ret: self.rx.get(&format!("ret{}", i + 1)).cloned().unwrap_or_default(), ret_dbfs: dbfs(self.ret_peak[i]) }).collect(),
            stn: self.stn.iter().enumerate().map(|(i, t)| types::Stn { n: i + 1, mic: t.mic, talkback: t.talkback, flick: t.flick.now(), open: t.open(),
                spk_db: t.spk_db, hs_l_db: t.hs_l_db, hs_r_db: t.hs_r_db, dim_db: t.dim_db, dimmed: t.dim_gain < 0.999,
                flow: flow_id(&format!("stn{}", i + 1)), dbfs: dbfs(t.peak),
                rx: self.rx.get(&format!("stn{}", i + 1)).cloned().unwrap_or_default(), mic_flow: flow_id(&format!("mic{}", i + 1)),
                chain: (0..CHAIN.len()).map(|k| chain_module(i + 1, k)).collect(), chain_live: t.chain_live,
                program: out.program[i] }).collect(),
            kinds: strs(&KINDS),
            src_dbfs: m(&self.src_peak, &SOURCES), dst_dbfs: m(&self.dst_peak, &DESTS),
            router: ROUTER.iter().map(|(k, f)| (k.to_string(), f.to_string())).collect(),
            // The output of each destination: its own mono flow, or for a turret its three-channel wbs-coms-stn<n>.
            flows: DESTS.iter().filter(|d| own_flow(d) || d.starts_with("STN")).map(|d| (d.to_string(), flow_id(d))).collect(),
            // Only the panels with a WebRTC backup leg (wbs-webrtc-<slot>): which leg is heard.
            ab: self.ab.iter().map(|(k, v)| (k.clone(), v.to_string())).collect(),
            error: self.errors.iter().chain(self.ep_errors.values()).cloned().collect::<Vec<_>>().join("; "),
        }
    }
    /// Gives the state as the GET reply, JSON. Why: `status` and the POST replies serve it.
    fn json(&self, out: &Outside) -> Value {
        serde_json::to_value(self.reply(out)).unwrap_or_default()
    }
}

/// What the GET reply shows from outside the COMS state: the sound card inputs, and whether each turret's mic is on
/// program (the tally).
///
/// Why: both can wait: `hw_inputs` runs pactl (each 5 s), and in a split Tap the tally store is in another process
/// (`is07`), one HTTP call each. Read under the state lock, they held the 1 ms COMS worker (real time) behind a page's
/// GET for 165 ms, and each ring of the mix jumped (Ward-Beck-Audio-Tap#35). They are read first, then the lock is
/// taken.
pub(crate) struct Outside {
    hw: Vec<Value>,
    program: [bool; LINES],
}

impl Outside {
    /// Reads them now, with no lock of the state held. Why: see `Outside`.
    pub(crate) fn read() -> Outside {
        Outside { hw: hw_inputs(), program: std::array::from_fn(|i| on_program(&flow_id(&format!("mic{}", i + 1)))) }
    }
}

/// Tells if flow `f` is on program: the tally program/<f> in the Tap's tally store is true (the NDI rack sets it).
///
/// Why: the M755 of a turret lights red while its voice is on air over NDI (NDI.WBSps.ca#4). The tally store is a
/// library, so COMS reads it without a dependency on the NDI plugin.
fn on_program(f: &str) -> bool {
    wbs_tally::value(&format!("program/{f}")) == Some(Value::Bool(true))
}

/// Gives the GET /api/coms reply. Why: plugin.rs serves it.
pub fn status() -> Value {
    let out = Outside::read();
    lock(state()).json(&out)
}

/// Gives the devices of the COMS engine (GET /api/plugins): the M451 master, the eight M7887 lines, the eight M7880
/// panels, the eight M7886 turrets, the eight IFBs and the matrix.
///
/// Why: the Tap lists each plugin's devices. It is fast: it reads the state under its lock (no sound-card scan).
pub fn devices() -> Vec<wbs_plugin::Device> {
    devices_of(&lock(state()))
}

/// Gives the devices of a state. Why: `devices` and the tests use it.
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
    for (kind, model, label) in [("LINE", "intercom-line", "M7887 LINE"), ("PNL", "intercom-panel", "M7880 PANEL")] {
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

/// Refuses flow `v` for receiver `k` when a COMS output, or (for a turret's mic stn<n>) that turret's own chain
/// output, is the flow or is on its signal path (wbs_plugin::path::upstream). Ok when the flow is empty.
///
/// Why: these make feedback. A loop through another application (COMS.WBSps.ca#2: a turret output out on NDI TX
/// and back on NDI RX) shows only on the path. The caller must not hold the COMS state lock: the walk reads the
/// COMS status. Limit: a loop through another machine has no hop on this Tap, so the walk cannot see it.
fn feeds_back(k: &str, v: &str) -> Result<(), String> {
    if v.is_empty() {
        return Ok(());
    }
    let turret = k.strip_prefix("stn").and_then(|n| n.parse::<usize>().ok());
    for f in wbs_plugin::path::upstream(v) {
        let via = if f == v { String::new() } else { format!(" through {f}") };
        if f.starts_with("wbs-coms-") {
            return Err(format!("a COMS receiver cannot take a COMS output: {v} would feed back{via}"));
        }
        // A turret's mic cannot take its own chain's output. The chain takes that mic, so this makes feedback.
        if let Some(n) = turret {
            if (0..CHAIN.len()).any(|j| rack_out(&chain_module(n, j)) == f) {
                return Err(format!("TURRET {n}'s mic cannot take its own chain's output: {v} would feed back{via}"));
            }
        }
    }
    Ok(())
}

/// Applies a POST /api/coms body to the state, saves it and gives the new GET reply.
///
/// Why: the face, IS-07, IS-12 and LOGIC change the rack through it. It refuses a COMS output as a receiver and a
/// turret's own chain output as its mic, because these make feedback. It also refuses them further up the signal
/// path of the flow (for example out on NDI TX and back on NDI RX), as far as the applications of this Tap tell it.
pub fn post(d: &Map<String, Value>) -> Result<Value, String> {
    // The body is read into its typed form first (body.rs): every key that is read is a key of the faces' schema, and
    // a bad key changes nothing.
    let b = body::parse(d)?;
    // The path walk asks each application, also COMS (its status), so it runs before the state lock.
    for (k, v) in b.rx.iter().flatten() {
        feeds_back(k, v)?;
    }
    // The NDI LINE preset sets NDI through the host, also before the lock (NDI's guard reads the COMS status). It
    // gives the line's new receiver; nothing in COMS changes until the rest of the body is applied below.
    let ndi_rx = match &b.ndi_line {
        Some(l) => {
            let k = format!("line{}", l.n);
            let cur = lock(state()).rx.get(&k).cloned().unwrap_or_default();
            Some((k.clone(), ndi_line::apply(l.n, l.on, l.source.as_deref(), &cur, |v| feeds_back(&k, v))?))
        }
        None => None,
    };
    let out = Outside::read();
    let mut lk = lock(state());
    let g = &mut *lk;
    if let Some((k, v)) = ndi_rx {
        g.labels.remove(&k);
        g.rx.insert(k, v);
        g.dirty = true;
    }
    if let Some(rx) = b.rx {
        for (k, v) in rx {
            g.labels.remove(&k);
            g.rx.insert(k, v);
        }
        g.dirty = true;
    }
    for (v, x) in [(b.op_talk, &mut g.op_talk), (b.prod_talk, &mut g.prod_talk), (b.slate, &mut g.slate)] {
        if let Some(v) = v {
            *x = v;
        }
    }
    if let Some(v) = b.threshold_db {
        g.threshold_db = v;
    }
    if let Some(v) = b.level_db {
        g.level_db = v;
    }
    if let Some(x) = b.xp {
        let mut cur = g.xp(&x.src, &x.dst);
        if let Some(v) = x.on {
            cur.on = v;
        }
        if let Some(v) = x.db {
            cur.db = v;
        }
        g.xp.insert((x.src, x.dst), cur);
    }
    if let Some(on) = b.all {
        // The ALL key of the M451: the talk to each talk bus and to the party bus at once.
        for t in ["TB1", "TB2", "TB3", "TB4", "PARTY"] {
            let mut cur = g.xp("TALK", t);
            cur.on = on;
            g.xp.insert(("TALK".into(), t.into()), cur);
        }
    }
    if let Some(i) = b.ifb {
        let f = &mut g.ifb[i.n - 1];
        if let Some(o) = i.order {
            let mut order: [String; IFB_ORDER] = Default::default();
            for (j, v) in o.into_iter().enumerate() {
                order[j] = v;
            }
            f.order = order;
        }
        if let (Some(j), Some(v)) = (i.slot, i.input) {
            f.order[j - 1] = v;
        }
        if let Some(v) = i.bus {
            f.order[0] = v;
        }
        if let Some(v) = i.depth_db {
            f.depth_db = v;
        }
    }
    if let Some(t) = b.stn {
        let st = &mut g.stn[t.n - 1];
        for (v, x) in [(t.mic, &mut st.mic), (t.talkback, &mut st.talkback)] {
            if let Some(v) = v {
                *x = v;
            }
        }
        if let Some(v) = t.flick {
            st.flick.set(v);
        }
        for (v, x) in [(t.spk_db, &mut st.spk_db), (t.hs_l_db, &mut st.hs_l_db), (t.hs_r_db, &mut st.hs_r_db), (t.dim_db, &mut st.dim_db)] {
            if let Some(v) = v {
                *x = v;
            }
        }
    }
    let v = g.json(&out);
    drop(lk);
    save();
    Ok(v)
}

/// Tests the API, the devices, the mix and the load of old saves. Why: these rules must not change without a test.
#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::mix_block;
    use crate::store::{load, LAYOUT};

    #[test]
    fn a_short_flick_still_blinks() {
        let mut f = Flick::default();
        assert!(!f.now());
        f.set(true);
        assert!(f.now());
        f.set(false);
        assert!(f.now(), "three blinks at least");
        f.since = std::time::Instant::now().checked_sub(Flick::MIN);
        assert!(!f.now());
        f.held = true;
        assert!(f.now(), "held: it goes on");
        f.since = std::time::Instant::now().checked_sub(Flick::MAX);
        assert!(!f.now(), "a window that closed does not leave it on");
    }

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

    /// Checks the guard through another application (COMS.WBSps.ca#2): a fake NDI RX that a COMS output feeds, and
    /// one that turret 1's chain output feeds, are refused; a clean one is taken.
    #[test]
    fn no_feedback_through_another_application() {
        wbs_plugin::path::provide(|f| match f {
            "coms-test-ndi-rx1" => Some(wbs_plugin::path::Hop::new().origin("NDI").flow("coms-test-ndi-tx1")),
            "coms-test-ndi-tx1" => Some(wbs_plugin::path::Hop::new().flow("wbs-coms-stn1")),
            "coms-test-ndi-rx2" => Some(wbs_plugin::path::Hop::new().flow("wbs-rack-m466-41")),
            _ => None,
        });
        let rx = |k: &str, v: &str| {
            let mut d = Map::new();
            d.insert("rx".into(), json!({ k: v }));
            post(&d)
        };
        let e = rx("line1", "coms-test-ndi-rx1").unwrap_err();
        assert!(e.contains("through wbs-coms-stn1"), "{e}");
        assert!(rx("stn1", "coms-test-ndi-rx2").unwrap_err().contains("TURRET 1"));
        assert!(rx("stn2", "coms-test-ndi-rx2").is_ok(), "another turret's chain is not a loop");
        assert!(rx("line1", "coms-test-clean").is_ok());
        rx("stn2", "").unwrap();
        rx("line1", "").unwrap();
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
        let v = status();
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
        assert_eq!(t["dim_db"], json!(-20.0), "the speaker dim is 20 dB by default");
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 5, "dim_db": 6}));
        assert_eq!(post(&d).unwrap()["stn"][4]["dim_db"], json!(0.0), "the dim tops out at 0 dB (no dim)");
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 5, "talkback": true}));
        assert_eq!(post(&d).unwrap()["stn"][4]["open"], json!(true), "TALKBACK holds it open");
        let mut d = Map::new();
        d.insert("stn".into(), json!({"n": 9}));
        assert!(post(&d).is_err(), "eight stations");
    }

    #[test]
    fn every_panel_its_own_endpoint() {
        // Three kinds × eight, each with a row and a column.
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

    /// Checks that a turret is on program while the tally program/<its mic flow> is true (NDI.WBSps.ca#4).
    #[test]
    fn ndi_program_lights_the_turret() {
        assert_eq!(status()["stn"][2]["program"], json!(false));
        wbs_tally::set("program/wbs-coms-mic3", "PROGRAM · wbs-coms-mic3", "NDI", json!(true), "ndi");
        assert_eq!(status()["stn"][2]["program"], json!(true));
        assert_eq!(status()["stn"][3]["program"], json!(false));
        wbs_tally::set("program/wbs-coms-mic3", "PROGRAM · wbs-coms-mic3", "NDI", json!(false), "ndi");
        assert_eq!(status()["stn"][2]["program"], json!(false));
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
        // Before each panel was its own endpoint, the turret was the far end of LINE 2.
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
        assert!(!g.stn[1].mic && g.stn[1].spk_db == -12.0, "the turret's levels kept, its mic OFF");
        // A save of this layout loads as it is.
        let mut g = Coms::new();
        load(&mut g, &json!({"layout": LAYOUT, "rx": {"line2": "x"}, "xp": {"TALK>LINE2": {"on": true, "db": 0}}}));
        assert!(!g.rx.contains_key("stn2") && !g.xp("TALK", "STN2").on);
    }

    #[test]
    fn a_restart_leaves_every_turret_mic_off() {
        // A saved MIC ON does not come back (COMS#4): the levels do, the mic is OFF.
        let mut g = Coms::new();
        assert!(g.stn[3].mic, "a line with no turret and no save talks as it always did");
        load(&mut g, &json!({"layout": LAYOUT, "rx": {"stn4": "wbs-flow-x"},
            "stn": [{"mic": true, "spk_db": -6}, {"mic": false}]}));
        assert!(!g.stn[0].mic && g.stn[0].spk_db == -6.0, "a saved MIC ON loads as OFF, its level kept");
        assert!(!g.stn[1].mic, "a saved MIC OFF stays OFF");
        assert!(!g.stn[3].mic && !g.stn[3].open(), "a patched turret with no saved state starts OFF");
        assert!(g.stn[5].mic, "an unpatched line with no saved state keeps its default");
    }

    #[test]
    fn the_speaker_dim_loads() {
        // COMS#3: the depth of each turret's speaker dim comes back from coms.json, inside -60 … 0 dB.
        let mut g = Coms::new();
        load(&mut g, &json!({"layout": LAYOUT, "stn": [{"dim_db": -12}, {"dim_db": -90}, {}]}));
        assert!(g.stn[0].dim_db == -12.0 && g.stn[1].dim_db == -60.0 && g.stn[2].dim_db == -20.0);
    }
}
