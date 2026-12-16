// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The typed GET /api/coms reply (XTM.WBSps.ca#22: one typed state schema for the faces and the crates).
//!
//! Why: the faces (web/coms.ts) read this reply. These structs give its JSON Schema (`schema/coms.schema.json`,
//! written by the test `schema_is_current`), and the XTM makes the TypeScript types of the faces from that file
//! (XTM tools/gen-types.mjs → web/api-types.ts). A field renamed here then fails `npx tsc --noEmit` in the XTM.
//!
//! The JSON is the same as the `json!` reply before: the same keys in the same order. The maps keep the order of
//! their keys (`schemars::Map` is an IndexMap with the feature preserve_order). The test `same_json_as_before`
//! checks it.
//!
//! The names of the structs are the names of the TypeScript types.

use schemars::{JsonSchema, Map};
use serde::Serialize;
use std::collections::BTreeMap;

/// A receiver slot: the flow that it takes ("" for none) and the label of that flow. Why: the faces show each input.
#[derive(Serialize, JsonSchema)]
pub struct Receiver {
    pub flow: String,
    pub label: String,
}

/// A sound card input of this machine, as a receiver value. Why: the faces list them for each receiver.
#[derive(Serialize, JsonSchema)]
pub struct HwInput {
    /// The receiver value, hw:<source>.
    pub id: String,
    /// The description of the source.
    pub label: String,
}

/// One crosspoint of the matrix. Why: the MATRIX face draws its keys from it.
#[derive(Serialize, JsonSchema)]
pub struct Xp {
    pub on: bool,
    /// The send level, dB.
    pub db: f64,
}

/// An IFB: its INTERRUPT ORDER (five inputs, each a gate; the first open one is heard) and how far the program goes
/// down. Why: the IFB face.
#[derive(Serialize, JsonSchema)]
pub struct Ifb {
    /// The IFB number, 1 … 8.
    pub n: usize,
    /// The first input of the order.
    pub bus: String,
    /// The interrupt order: five inputs ("" = an empty slot).
    pub order: Vec<String>,
    /// How far the program goes down while an input talks, dB.
    pub depth_db: f64,
    /// The gate of each input of the order is open.
    pub open: Vec<bool>,
    /// The input that is heard now (1 … 5), null for none.
    pub live: Option<usize>,
    /// An input is heard now.
    pub keyed: bool,
    /// The output flow of the IFB (wbs-coms-ifb<n>).
    pub flow: String,
    /// The peak of the output, dBFS.
    pub dbfs: f64,
    /// The RETURN: the talkback of the talent (receiver ret<n>).
    pub ret: String,
    /// The peak of the RETURN, dBFS.
    pub ret_dbfs: f64,
}

/// An M7886 announcer turret, STN n: its mic latched (MIC ON / OFF) or held (TALKBACK), and its listening levels.
/// Why: the turret face.
#[derive(Serialize, JsonSchema)]
pub struct Stn {
    /// The turret number, 1 … 8.
    pub n: usize,
    /// MIC ON (latched).
    pub mic: bool,
    /// TALKBACK (held).
    pub talkback: bool,
    /// The M755 TALLY beside it blinks now (FLICK is held, or was pushed in the last 0.9 s).
    pub flick: bool,
    /// The mic is open (MIC ON or TALKBACK).
    pub open: bool,
    /// The speaker level, dB.
    pub spk_db: f64,
    /// The headset left level, dB.
    pub hs_l_db: f64,
    /// The headset right level, dB.
    pub hs_r_db: f64,
    /// The depth of the speaker dim while the mic is open, dB.
    pub dim_db: f64,
    /// The speaker is dimmed now.
    pub dimmed: bool,
    /// Its STN n mix (wbs-coms-stn<n>: 1 speaker, 2 headset L, 3 headset R).
    pub flow: String,
    /// The peak of the mix, dBFS.
    pub dbfs: f64,
    /// The receiver of its mic (stn<n>).
    pub rx: String,
    /// Its voice alone (wbs-coms-mic<n>).
    pub mic_flow: String,
    /// The three modules of its mic chain (GATE → EQ → COMPRESSOR).
    pub chain: Vec<String>,
    /// The last block of its mic came through the chain (not dry).
    pub chain_live: bool,
    /// Its voice (mic_flow) is on program: an NDI transmitter sends it and the far end's tally says PROGRAM (the
    /// Tap's tally program/<mic_flow>, NDI.WBSps.ca#4). The M755 beside the turret lights red.
    pub program: bool,
}

/// The GET /api/coms reply. Why: the faces poll it ten times a second.
#[derive(Serialize, JsonSchema)]
pub struct Coms {
    /// The sources of the matrix (the rows).
    pub sources: Vec<String>,
    /// The destinations of the matrix (the columns).
    pub dests: Vec<String>,
    /// The receiver slots, in the Tap's order.
    pub rx_slots: Vec<String>,
    /// The sound card inputs.
    pub hw_inputs: Vec<HwInput>,
    /// Each receiver slot.
    pub rx: Map<String, Receiver>,
    /// The OPERATOR talk key of the M451.
    pub op_talk: bool,
    /// The PRODUCER talk key of the M451.
    pub prod_talk: bool,
    /// SLATE of the M451.
    pub slate: bool,
    pub threshold_db: f64,
    pub level_db: f64,
    /// The gain reduction now, dB.
    pub gr_db: f64,
    /// Each crosspoint, "SOURCE>DEST".
    pub xp: Map<String, Xp>,
    /// The inputs that an IFB's interrupt can take: the buses, then the matrix's sources.
    pub ifb_inputs: Vec<String>,
    /// The eight IFBs.
    pub ifb: Vec<Ifb>,
    /// The eight M7886 turrets.
    pub stn: Vec<Stn>,
    /// The kinds of panel (LINE, PNL, STN).
    pub kinds: Vec<String>,
    /// The peak of each source, dBFS.
    pub src_dbfs: Map<String, f64>,
    /// The peak of each destination, dBFS.
    pub dst_dbfs: Map<String, f64>,
    /// The router's transmitters on the matrix: MXL67-n → its flow.
    pub router: Map<String, String>,
    /// The output flow of each destination.
    pub flows: Map<String, String>,
    /// The panels with a WebRTC backup leg: which leg is heard ("A", "B" or "DEAD").
    pub ab: BTreeMap<String, String>,
    pub error: String,
}
