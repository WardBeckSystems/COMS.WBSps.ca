// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The receivers of the COMS engine: an MXL flow or a sound card input, read as mono or stereo blocks.
//!
//! Why a separate file: reading a receiver is one job. engine.rs reads each receiver through `In`, and lib.rs lists
//! the sound card inputs in GET (`hw_inputs`, re-exported).

use crate::RATE;
use serde_json::{json, Value};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use wbs_rackio::{lock, Reader, MAX_BLOCK};

/// One receiver: its reader (mono: the mean of its first two channels) and its read position.
///
/// Why: the engine keeps one for each receiver slot and opens it again when the slot changes.
#[derive(Default)]
pub(crate) struct In {
    pub(crate) src: String,
    pub(crate) r: Option<Reader>,
    pub(crate) cursor: usize,
    /// A sound card input (`hw:<source>`): what parec captured, mono, not yet taken.
    pub(crate) hw: Option<Hw>,
    /// The read buffers, kept from block to block. Why: no allocation on the audio thread (Ward-Beck-Audio-Tap#17).
    pub(crate) buf: Vec<Vec<f32>>,
}

/// A sound card input captured by parec: mono (the mean of two channels) at 48 kHz, into a short queue that the
/// engine takes from.
///
/// Why: the user asked for it (user, 2026-12-06: "it could be the windows sound card … or anything as a tx input").
pub(crate) struct Hw {
    q: Arc<Mutex<std::collections::VecDeque<f64>>>,
    child: std::process::Child,
}

/// Stops parec. Why: a changed or removed receiver must not leave a parec running.
impl Drop for Hw {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Hw {
    /// Starts parec on a PipeWire / PulseAudio source and a thread that fills the queue (max. 100 ms behind). Gives
    /// None when parec does not start. Why: the engine opens `hw:` receivers with it.
    pub(crate) fn open(source: &str) -> Option<Hw> {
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
                // Never more than 100 ms behind.
                let over = q.len().saturating_sub(RATE as usize / 10);
                q.drain(..over);
            }
        }).ok()?;
        Some(Hw { q, child })
    }
}

/// Gives the sound card inputs of this machine (the PipeWire / PulseAudio sources that are not monitors or the
/// Tap's own), as receiver values `hw:<name>` with their descriptions.
///
/// Why: the face lists them for each receiver. The list is cached for 5 s, so that GET does not run pactl each time.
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
    /// Gives `n` samples: the samples that it has, then silence. The two channels stay apart when `stereo`.
    ///
    /// Why: the A/B select takes the backup leg's block with it (failover.rs). The engine uses `take_into`.
    pub(crate) fn take(&mut self, n: usize, stereo: bool) -> [Vec<f64>; 2] {
        let mut out = [Vec::new(), Vec::new()];
        self.take_into(n, stereo, &mut out);
        out
    }

    /// Takes `n` samples into `out` (kept by the engine): the samples that it has, then silence. The two channels stay
    /// apart when `stereo`; else `out[0]` is mono and `out[1]` silent. A reader more than one block behind jumps
    /// forward, and the jump is counted as a dropout (wbs-rackio `dropouts`, thread "coms").
    ///
    /// Why: the engine takes one block from each receiver every 5 ms, with no allocation (docs/ELASTIC-DSP.md R4, R6;
    /// Ward-Beck-Audio-Tap#17).
    pub(crate) fn take_into(&mut self, n: usize, stereo: bool, out: &mut [Vec<f64>; 2]) {
        for o in out.iter_mut() {
            o.clear();
            o.resize(n, 0.0);
        }
        if let Some(h) = &self.hw {
            let mut q = lock(&h.q);
            let a = q.len().min(n);
            for (i, v) in q.drain(..a).enumerate() {
                out[0][i] = v;
                out[1][i] = v;
            }
            return;
        }
        let Some(r) = &self.r else { return };
        let Some(head) = r.head() else {
            self.r = None;
            return;
        };
        let len = r.len().max(1);
        let mut a = (head + len - self.cursor) % len;
        if a > MAX_BLOCK {
            self.cursor = (head + len - MAX_BLOCK) % len;
            a = MAX_BLOCK;
            wbs_rackio::dropouts::counter("coms").jump(None);
        }
        let a = a.min(n);
        if a == 0 {
            return;
        }
        r.read_into(self.cursor, a, &mut self.buf);
        self.cursor = (self.cursor + a) % len;
        let c = &self.buf;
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
    }
}
