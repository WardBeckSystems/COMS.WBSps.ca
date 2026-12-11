# COMS.WBSps.ca

The COMS rack of the Ward-Beck XTM, shown as **INTERCOM** (the footer's INPUTS drop-up): the talk buses. An operator
mic, the keys that route it, the coms lines, the headphone interrupts and the party bus, every crosspoint and send
level adjustable.

| Module | |
|---|---|
| **M451 Talkback** (1977) | OPERATOR and PRODUCER mics (MXL receivers), each heard only while its key is in (the M451's muting switches); THRESHOLD of its 5:1 compressor (1 ms attack, 1 s release), LEVEL; SLATE, the 25 Hz slating oscillator 20 dB under nominal; the routing keys TB 1 … 4, PARTY, and ALL (every bus at once) |
| **M7887 Coms Line** ×8 | a coms line's (its own model no., not the console's M494; still addressed …/M494.n) receiver (what comes back) and transmitter (`wbs-coms-line1` …). The red screen at the top shows its name, else what it receives; a click names it on the QWERTY dot keyboard (T9 offers the lines' names and what they receive; kept in this browser; the name goes on its strips, the IFB lists and the MATRIX). Under it TALK and CUE LEVEL (the RX and TX lamps at their top right) and CUE (PROGRAM down the line); below, the intercom keys in three rows of three, a cell per coms line and the ninth ALL (every other line at once): the upper key TALK to that line, the lower LISTEN to it, the line's own cell white (PARTY above, TALK: the M451 down the line, below). Each row has a red name strip above and a yellow number strip under; a click on a yellow cell writes your own label there (Enter keeps it, Escape leaves it; kept in this browser) |
| **IFB** ×2 | the headphone interrupt, drawn in the Monitoring rack after the M475As (`ComsView(el, { part: 'ifb' })`): a PROGRAM receiver; INTERRUPT ORDER, five inputs, each a red screen (click or right click assigns it: the buses, TALK, PROGRAM, the lines, the router's MXL67s) with a gate lamp lit while it is open, the first open one heard; how far the program goes DOWN while it talks (down in 10 ms, back in 0.5 s); the INTERRUPT lamp. Out as `wbs-coms-ifb1` / `2`, two channels |
| **MATRIX** (three wide) | the router's own crosspoint buttons: sources TALK, PROGRAM, LINE 1 … 8 and, under ROUTER, the router's transmitters MXL67-1 … 6 down; destinations TB 1 … 4, LINE 1 … 8, PARTY across; a lit cell is on, its send level in it. Click: on / off; wheel or drag: the level; double-click: 0 dB. PROGRAM's (cue) receiver under it |
| **VU** ×2, Test Meters | two edgewise VUs each (the M466M / M467 movement), on any point of the intercom: a bus, a line's RX (what comes back) or TX (what goes down it), TALK, PROGRAM, the IFBs, the router's transmitters. The red screen over each says what it reads; a click picks (kept in this browser). 0 VU = −18 dBFS |
| **M7886 Announcer Turret** ×8, each with its mic chain | TURRETS tabs, a rack per turret: the turret (four wide; MIC ON / OFF, TALKBACK, SPEAKER and HEADSET levels, its mic picked at the RX lamp) then its mic's processing, the insert racks' own modules and DSP: **M462B** EQ → **M466** compressor (its **M466M** meter beside it) → **M467** gate, ids `M462B.41` / `M466.41` / `M467.41` for TURRET 1 … `.48` for TURRET 8 (user, 2026-12-10: "turret then channel of processing for the microphone"). The Tap wires them by itself (`wire_chains`: the turret's raw mic out on `wbs-coms-stnin<n>`, each module fed by the one before, `/api/racks`; a module already receiving something is left alone) and hears the turret's mic from the M467's output (`wbs-rack-m467-4n`) while the chain runs, dry while it does not; each module's IN key is its bypass. `GET /api/coms` `stn[i].chain`, `stn[i].chain_live` |
| **MICROCOM III** (four wide) | the MicroCOM III Assignment Software of [Microcom-Simulator](https://github.com/WardBeckSystems/Microcom-Simulator) (submodule `Microcom-Simulator/`, `src/mc3`) on its 80 × 25 screen; click it to type (Alt+1 … Alt+0 = F1 … F10). Its matrix engine (32 productions × 64 ports) runs in the Tap ([Microcom-Simulator](https://github.com/WardBeckSystems/Microcom-Simulator) `rust/`, `/api/microcom`: the software's WebSocket carried over HTTP, open / send / poll / close); without the Tap the simulator's own engine runs in this browser. The software's status panel says which ("Matrix Engine:") |

Every bus is an MXL flow (`wbs-coms-tb1` … `tb4`, `wbs-coms-party`), there for the router and every receiver. The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) does the audio
(`rust/`, `GET` / `POST /api/coms`); rest the pointer on any key, knob or cell for its API call.
Without the Tap the modules are drawn in colour, nothing lit. Polled and drawn only while on screen.

The second tab: ← PANELS, the MATRIX, the two VUs and MICROCOM III, ten modules.

`web/index.ts` draws and drives the rack (the panel parts are the XTM's `src/modules/insert-rack.ts`, the screens and
keyboard its `src/views/xtm/lib/` dot matrix), `web/coms.ts` polls the TAP, `web/mc3.ts` runs MICROCOM III, `web/coms.css` the MATRIX, the strips and the screen.
Clone with `--recursive` (or `git submodule update --init`) for `Microcom-Simulator/`.

## Parameters

Every setting of the rack is declared in the Tap's parameter registry (`rust/src/plugin.rs` `params()`, `GET /api/params?module=coms`): `coms/talkback/op`, `coms/xp/talk/tb1/on`, `coms/ifb/2/order/1`, `coms/stn/3/mic`: about 2,700, every MATRIX crosspoint included. Each is an NMOS IS-07 tally and an IS-12 object of the same path, and the XTM's API card names it.

## Layout

The face and the engine go together, one repo:

| | |
|---|---|
| `web/` | the XTM face, mounted in [XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca) as `COMS.WBSps.ca/` |
| `rust/` | the [Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) plugin (crate `wbs-coms`, `/api/coms`), mounted in the Tap as `modules/COMS.WBSps.ca/` and built in its workspace (it plugs into the Tap's `plugin/` contract) |

Test procedure and link check: [TEST.md](TEST.md).

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
