# COMS.WBSps.ca

The COMS rack of the Ward-Beck XTM: the talk buses. An operator mic, the keys that route it, the coms lines, the
headphone interrupts and the party bus, every crosspoint and send level adjustable.

| Module | |
|---|---|
| **M451 Talkback** (1977) | OPERATOR and PRODUCER mics (MXL receivers), each heard only while its key is in (the M451's muting switches); THRESHOLD of its 5:1 compressor (1 ms attack, 1 s release), LEVEL; SLATE, the 25 Hz slating oscillator 20 dB under nominal; the routing keys TB 1 … 4, PARTY, and ALL (every bus at once) |
| **M494 Coms Line** ×8 | a coms line's receiver (what comes back, on its red screen) and transmitter (`wbs-coms-line1` …); under the screen TALK and CUE LEVEL (the RX and TX lamps at their top right) and CUE (PROGRAM down the line); below, the intercom keys in three rows of three, a cell per coms line and the ninth ALL (every other line at once): the upper key TALK to that line, the lower LISTEN to it, the line's own cell white (PARTY above, TALK: the M451 down the line, below) |
| **IFB** ×2 | the headphone interrupt: a program receiver, the bus that interrupts it (TB 1 … 4, PARTY), how far the program goes DOWN while it talks (down in 10 ms, back in 0.5 s); out as `wbs-coms-ifb1` / `2`, two channels |
| **MATRIX** (three wide) | the router's own crosspoint buttons: sources TALK, PROGRAM, LINE 1 … 4 and the router's transmitters MXL67-1 … 6 down, destinations TB 1 … 4, LINE 1 … 4, PARTY across; a lit cell is on, its send level in it. Click: on / off; wheel or drag: the level; double-click: 0 dB. PROGRAM's (cue) receiver under it |

Every bus is an MXL flow (`wbs-coms-tb1` … `tb4`, `wbs-coms-party`), there for the router and every receiver. The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) does the audio
(`apps/inserts/src/coms.rs`, `GET` / `POST /api/coms`); rest the pointer on any key, knob or cell for its API call.

`web/index.ts` draws and drives the rack (the panel parts are the XTM's `src/modules/insert-rack.ts`), `web/coms.ts`
polls the TAP, `web/coms.css` the MATRIX.

Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved.
