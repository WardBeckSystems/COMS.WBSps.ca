// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The A/B select of each intercom endpoint (XTM.WBSps.ca#91): leg A is the raw PCM receive (primary), leg B is the
//! WebRTC backup flow `wbs-webrtc-<slot>` (line1 … 8, pnl1 … 8, stn1 … 8).
//!
//! - A → B: the write head of A has not moved for more than 20 ms, and B is alive.
//! - B → A: A is healthy for 2 s without a break (hysteresis).
//! - Both dead: DEAD. The output is silence (neither leg has new samples).
//! - Each switch is a 5 ms crossfade (240 samples at 48 kHz).
//! - Alignment: step on switch (the decision of #91). The PCM leg keeps its own latency; the step of 20 … 60 ms at a
//!   switch is heard once.
//!
//! An endpoint with no backup flow stays on A: nothing changes until a WebRTC peer writes its `wbs-webrtc-<slot>`.
//!
//! Why a separate file: the switch is one job. engine.rs calls `Select::pick` for each endpoint, and the tests drive
//! the state machine with made-up ages.

use crate::inputs::In;
use crate::RATE;
use std::time::Instant;

/// A leg is dead when its write head has not moved for longer than this (ms).
pub(crate) const STALE_MS: f64 = 20.0;
/// A must be healthy this long without a break before B goes back to A (ms).
pub(crate) const HOLD_MS: f64 = 2000.0;
/// The length of the crossfade at a switch (ms).
pub(crate) const XFADE_MS: f64 = 5.0;

/// The leg that is heard. Why: the state of the switch, and its name in GET /api/coms (`ab`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Leg {
    A,
    B,
    Dead,
}

impl Leg {
    /// Gives the name in GET: "A", "B" or "DEAD". Why: the face lights its lamp from it (green, amber, red).
    pub(crate) fn name(self) -> &'static str {
        match self {
            Leg::A => "A",
            Leg::B => "B",
            Leg::Dead => "DEAD",
        }
    }
}

/// The switch state machine of one endpoint, with no clock and no audio.
///
/// Why: `step` takes the ages of the two legs and the time since the last step, so that the tests can drive it.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Switch {
    pub(crate) leg: Leg,
    /// How long A has been healthy without a break (ms), while on B.
    healthy_ms: f64,
}

impl Default for Switch {
    /// Starts on A. Why: the primary is the normal state.
    fn default() -> Self {
        Switch { leg: Leg::A, healthy_ms: 0.0 }
    }
}

impl Switch {
    /// Moves the state on by one block. `age_a` and `age_b` are the ages of the write heads (ms; infinity when the
    /// leg is not open), `dt` is the length of the block (ms). Gives the leg to hear.
    ///
    /// Why: the rules of #91 in one place (A → B at > 20 ms, back after 2 s healthy, DEAD when both are stale).
    pub(crate) fn step(&mut self, age_a: f64, age_b: f64, dt: f64) -> Leg {
        let (a_ok, b_ok) = (age_a <= STALE_MS, age_b <= STALE_MS);
        self.leg = match self.leg {
            Leg::A if a_ok => Leg::A,
            Leg::A | Leg::Dead if b_ok && !a_ok => Leg::B,
            Leg::A => Leg::Dead,
            // From DEAD there is nothing to keep: A at once when it is back.
            Leg::Dead if a_ok => Leg::A,
            Leg::Dead => Leg::Dead,
            Leg::B => {
                self.healthy_ms = if a_ok { self.healthy_ms + dt } else { 0.0 };
                if self.healthy_ms >= HOLD_MS {
                    Leg::A
                } else if !a_ok && !b_ok {
                    Leg::Dead
                } else {
                    Leg::B
                }
            }
        };
        if self.leg != Leg::B {
            self.healthy_ms = 0.0;
        }
        self.leg
    }
}

/// Mixes the two legs into `a`, sample by sample: `x` is the share of B (0 = A, 1 = B). It moves towards the leg
/// by 1 / (5 ms) each sample. In DEAD it stays where it is (both legs are silent).
///
/// Why: a switch without a click. The tests check the length of the fade.
pub(crate) fn crossfade(x: &mut f64, leg: Leg, a: &mut [f64], b: &[f64]) {
    let d = 1000.0 / (XFADE_MS * RATE as f64);
    let to = match leg {
        Leg::A => 0.0,
        Leg::B => 1.0,
        Leg::Dead => *x,
    };
    for (i, s) in a.iter_mut().enumerate() {
        *x = if *x < to { (*x + d).min(to) } else { (*x - d).max(to) };
        *s = *s * (1.0 - *x) + b.get(i).copied().unwrap_or(0.0) * *x;
    }
}

/// The age of a receiver's write head: when the head last moved.
///
/// Why: the MXL ring has no time of its last write, so the engine watches the head from block to block.
#[derive(Default)]
pub(crate) struct Age {
    head: Option<usize>,
    moved: Option<Instant>,
}

impl Age {
    /// Gives the age of the write head of `rx` now (ms). A sound card input is always fresh; a closed receiver is
    /// infinitely old. Why: `Switch::step` takes it.
    pub(crate) fn of(&mut self, rx: &In, now: Instant) -> f64 {
        if rx.hw.is_some() {
            return 0.0;
        }
        let head = rx.r.as_ref().and_then(|r| r.head());
        if head.is_none() {
            *self = Age::default();
            return f64::INFINITY;
        }
        if head != self.head {
            self.head = head;
            self.moved = Some(now);
        }
        self.moved.map_or(f64::INFINITY, |t| now.duration_since(t).as_secs_f64() * 1000.0)
    }
}

/// The select of one endpoint: its backup receiver, the ages of both legs, the switch and the crossfade.
///
/// Why: engine.rs keeps one for each line, panel and turret.
#[derive(Default)]
pub(crate) struct Select {
    pub(crate) backup: In,
    age_a: Age,
    age_b: Age,
    pub(crate) sw: Switch,
    x: f64,
}

impl Select {
    /// Makes the select of a receiver slot, on A, with its backup leg wbs-webrtc-<slot> (stn1 → wbs-webrtc-stn1),
    /// not yet open. Why: the WebRTC module writes each peer under this name; the engine opens it when it exists.
    pub(crate) fn new(slot: &str) -> Select {
        Select { backup: In { name: format!("{slot} backup"), src: format!("wbs-webrtc-{slot}"), ..In::default() }, ..Select::default() }
    }

    /// Takes the block of the backup leg (always, so that it stays at its head) and mixes the leg that is heard into
    /// `a`. Gives the leg when a backup flow is open, None when there is none (then `a` is not touched).
    ///
    /// Why: the engine calls it for each endpoint after it took the primary block.
    pub(crate) fn pick(&mut self, primary: &In, a: &mut [f64], dt_ms: f64, now: Instant) -> Option<Leg> {
        let age_a = self.age_a.of(primary, now);
        if self.backup.r.is_none() {
            self.sw = Switch::default();
            self.x = 0.0;
            return None;
        }
        let age_b = self.age_b.of(&self.backup, now);
        let [b, _] = self.backup.take(a.len(), false);
        let leg = self.sw.step(age_a, age_b, dt_ms);
        crossfade(&mut self.x, leg, a, &b);
        Some(leg)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Drives a switch through `ms` of 5 ms blocks with fixed ages. Why: the tests below.
    fn run(s: &mut Switch, age_a: f64, age_b: f64, ms: f64) -> Leg {
        let mut t = 0.0;
        let mut leg = s.leg;
        while t < ms {
            leg = s.step(age_a, age_b, 5.0);
            t += 5.0;
        }
        leg
    }

    #[test]
    fn a_to_b_after_20_ms() {
        let mut s = Switch::default();
        assert_eq!(s.step(20.0, 1.0, 5.0), Leg::A, "20 ms is still fresh");
        assert_eq!(s.step(25.0, 1.0, 5.0), Leg::B, "older than 20 ms: the backup");
    }

    #[test]
    fn back_to_a_after_2_s_healthy() {
        let mut s = Switch::default();
        s.step(100.0, 1.0, 5.0);
        assert_eq!(run(&mut s, 1.0, 1.0, 1995.0), Leg::B, "1.995 s healthy: still on B");
        assert_eq!(s.step(1.0, 1.0, 5.0), Leg::A, "2 s healthy: back to A");
    }

    #[test]
    fn a_break_restarts_the_hold() {
        let mut s = Switch::default();
        s.step(100.0, 1.0, 5.0);
        run(&mut s, 1.0, 1.0, 1500.0);
        assert_eq!(s.step(50.0, 1.0, 5.0), Leg::B, "A failed again");
        assert_eq!(run(&mut s, 1.0, 1.0, 1500.0), Leg::B, "the 2 s start again");
        assert_eq!(run(&mut s, 1.0, 1.0, 500.0), Leg::A);
    }

    #[test]
    fn both_dead_then_back() {
        let mut s = Switch::default();
        assert_eq!(s.step(f64::INFINITY, f64::INFINITY, 5.0), Leg::Dead);
        assert_eq!(s.step(f64::INFINITY, 1.0, 5.0), Leg::B, "the backup comes back first");
        assert_eq!(s.step(f64::INFINITY, 30.0, 5.0), Leg::Dead, "the backup dies too");
        assert_eq!(s.step(1.0, f64::INFINITY, 5.0), Leg::A, "from DEAD, A at once");
    }

    #[test]
    fn crossfade_takes_5_ms() {
        let n = (XFADE_MS * RATE as f64 / 1000.0) as usize;
        let mut x = 0.0;
        let mut a = vec![1.0; n + 10];
        crossfade(&mut x, Leg::B, &mut a, &vec![0.0; n + 10]);
        assert!(a[0] < 1.0 && a[0] > 0.99, "the fade starts at once");
        assert!(a[n / 2] > 0.4 && a[n / 2] < 0.6, "half way at 2.5 ms");
        assert!(a[n - 1] < 1e-6 && a[n + 9] == 0.0, "all B after 5 ms");
        assert_eq!(x, 1.0);
        let mut a = vec![1.0; 4];
        crossfade(&mut x, Leg::Dead, &mut a, &[0.5; 4]);
        assert_eq!(x, 1.0, "DEAD holds the mix");
    }
}
