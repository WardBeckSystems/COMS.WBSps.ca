// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The tests of the typed GET /api/coms reply (types.rs, XTM.WBSps.ca#22).
//!
//! - `same_json_as_before`: the typed reply gives the same JSON as the `json!` reply before it, so the faces do not
//!   change.
//! - `schema_is_current`: schema/coms.schema.json is the schema of the reply now. A change to types.rs fails it until
//!   the file is written again: `WBS_SCHEMA_BLESS=1 cargo test -p wbs-coms schema_is_current`, then commit the file and
//!   run `node tools/gen-types.mjs` in the XTM.

use super::*;

/// Gives the reply of state `g` as the `json!` code gave it before types.rs (kept here word for word).
///
/// Why: `same_json_as_before` compares the typed reply with it.
fn json_before(g: &Coms) -> Value {
    let xp: Map<String, Value> = SOURCES
        .iter()
        .flat_map(|s| DESTS.iter().map(move |d| (*s, *d)))
        .map(|(s, d)| { let x = g.xp(s, d); (format!("{s}>{d}"), json!({"on": x.on, "db": x.db})) })
        .collect();
    let rx: Map<String, Value> = RX
        .iter()
        .map(|k| (k.to_string(), json!({"flow": g.rx.get(*k).cloned().unwrap_or_default(), "label": g.labels.get(*k).cloned().unwrap_or_default()})))
        .collect();
    let m = |p: &BTreeMap<String, f64>, keys: &[&str]| keys.iter().map(|k| (k.to_string(), json!(dbfs(*p.get(*k).unwrap_or(&0.0))))).collect::<Map<String, Value>>();
    json!({
        "sources": &SOURCES[..], "dests": &DESTS[..], "rx_slots": &RX[..], "hw_inputs": hw_inputs(),
        "rx": rx, "op_talk": g.op_talk, "prod_talk": g.prod_talk, "slate": g.slate,
        "threshold_db": g.threshold_db, "level_db": g.level_db, "gr_db": (g.gr_db * 10.0).round() / 10.0,
        "xp": xp,
        "ifb_inputs": IFB_BUSES.iter().chain(SOURCES.iter()).collect::<Vec<_>>(),
        "ifb": g.ifb.iter().enumerate().map(|(i, f)| json!({"n": i + 1, "bus": f.order[0], "order": f.order, "depth_db": f.depth_db,
            "open": f.hold.iter().map(|h| *h > 0.0).collect::<Vec<_>>(), "live": f.live.map(|j| j + 1), "keyed": f.live.is_some(),
            "flow": flow_id(&format!("ifb{}", i + 1)), "dbfs": dbfs(g.ifb_peak[i]),
            "ret": g.rx.get(&format!("ret{}", i + 1)).cloned().unwrap_or_default(), "ret_dbfs": dbfs(g.ret_peak[i])})).collect::<Vec<_>>(),
        "stn": g.stn.iter().enumerate().map(|(i, t)| json!({"n": i + 1, "mic": t.mic, "talkback": t.talkback, "open": t.open(),
            "spk_db": t.spk_db, "hs_l_db": t.hs_l_db, "hs_r_db": t.hs_r_db, "dim_db": t.dim_db, "dimmed": t.dim_gain < 0.999,
            "flow": flow_id(&format!("stn{}", i + 1)), "dbfs": dbfs(t.peak),
            "rx": g.rx.get(&format!("stn{}", i + 1)).cloned().unwrap_or_default(), "mic_flow": flow_id(&format!("mic{}", i + 1)),
            "chain": (0..CHAIN.len()).map(|k| chain_module(i + 1, k)).collect::<Vec<_>>(), "chain_live": t.chain_live,
            "program": on_program(&flow_id(&format!("mic{}", i + 1)))})).collect::<Vec<_>>(),
        "kinds": KINDS,
        "src_dbfs": m(&g.src_peak, &SOURCES), "dst_dbfs": m(&g.dst_peak, &DESTS),
        "router": ROUTER.iter().map(|(k, f)| (k.to_string(), json!(f))).collect::<Map<String, Value>>(),
        "flows": DESTS.iter().filter(|d| own_flow(d) || d.starts_with("STN")).map(|d| (d.to_string(), json!(flow_id(d)))).collect::<Map<String, Value>>(),
        "ab": &g.ab,
        "error": g.errors.join("; "),
    })
}

/// Checks that the typed reply is the same JSON text (keys, order, numbers) as before, for a new state and a changed
/// one.
#[test]
fn same_json_as_before() {
    let mut g = Coms::new();
    let text = |g: &Coms| (serde_json::to_string(&g.reply()).unwrap(), serde_json::to_string(&json_before(g)).unwrap());
    let (now, before) = text(&g);
    assert_eq!(now, before);
    g.rx.insert("stn3".into(), "wbs-mic".into());
    g.labels.insert("stn3".into(), "MIC".into());
    g.rx.insert("ret2".into(), "wbs-ret".into());
    g.xp.insert(("TALK".into(), "TB3".into()), Xp { on: true, db: -6.0 });
    g.ifb[1].live = Some(2);
    g.ifb[1].hold[2] = 10.0;
    g.ifb_peak[1] = 0.5;
    g.stn[4].talkback = true;
    g.stn[4].dim_gain = 0.1;
    g.src_peak.insert("TALK".into(), 0.25);
    g.dst_peak.insert("TB3".into(), 0.125);
    g.gr_db = -3.26;
    g.ab.insert("pnl2".into(), "B");
    g.errors = vec!["one".into(), "two".into()];
    let (now, before) = text(&g);
    assert_eq!(now, before);
}

/// Checks that schema/coms.schema.json is the JSON Schema of the reply now (`WBS_SCHEMA_BLESS=1` writes it).
///
/// Why: the XTM makes the TypeScript types of the faces from this file; a change here that is not committed would
/// leave the faces on the old types.
#[test]
fn schema_is_current() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("schema/coms.schema.json");
    let now = serde_json::to_string_pretty(&schemars::schema_for!(types::Coms)).unwrap() + "\n";
    if std::env::var("WBS_SCHEMA_BLESS").is_ok_and(|v| v == "1") {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(&path, &now).unwrap();
        return;
    }
    let stored = std::fs::read_to_string(&path).unwrap_or_default();
    assert!(stored == now, "{} is not the schema of the reply now: WBS_SCHEMA_BLESS=1 cargo test -p wbs-coms schema_is_current, then node tools/gen-types.mjs in the XTM", path.display());
}
