# COMS.WBSps.ca

The **INTERCOM** of the Ward-Beck XTM: talk from anyone to anyone, over one 48 kHz matrix in the Ward-Beck Audio Tap.
It has the M451 talkback, 8 coms lines, 8 panels, 8 announcer turrets, 8 headphone interrupts (IFB) and a party bus.

## How to use

Open **INTERCOM** in the footer. Its tabs: the two super panels (M451, eight M7888, M5040R), the MATRIX (M712M), the test meters
(M405F) with MICROCOM III (M7003), a bucket for each turret, the PANELS (M7880) and the MODULAR PANEL (M7887). The IFBs (M7889) are under
**MONITORING → IFB**.

Talk to a line, the first time:

1. On the M451, push the bottom screw. RECEIVERS opens.
2. Pick your microphone at OPERATOR MIC.
3. On the MATRIX, push the cell where TALK meets LINE 1. It lights.
4. On the M451, push OPERATOR and speak. LINE 1 hears you on the flow `wbs-coms-line1`.
5. Pick the return of LINE 1 at RX on its M7887. RX turns green when the line talks.
6. On the MATRIX, push the cell where LINE 1 meets another line or panel. That one hears LINE 1.

Good to know:

- A lit key or cell is on. A red screen is something to pick. A yellow screen is a name to write.
- In each pair of keys, the upper one talks and the lower one listens.
- After a restart, each turret microphone is off.
- Without the Tap, the modules show, but nothing lights.

## Controls

| Module | |
|---|---|
| **M451 Talkback** (1977) | OPERATOR and PRODUCER mics (MXL receivers), each heard only while its key is in (the M451's muting switches); THRESHOLD of its 5:1 compressor (1 ms attack, 1 s release), LEVEL; SLATE, the 25 Hz slating oscillator 20 dB under nominal; the routing keys TB 1 … 4, PARTY, and ALL (every bus at once). It has the super panel user's line on its face too: the line's name, RX / TX, the TALK and CUE levels, NDI, CUE with its program, and the LINE screen (a click: the next line) |
| **M7888 Super Panel** ×8 | six assignable keys a module (TALK over LISTEN), with a name screen and a tape each, in two groups (BACK / NEXT), for the line of the M451 beside them. Two super panels, each a bucket: M451, eight M7888, M5040R |
| **M5040R Intercom ANC Receiver** | every message of the intercom, newest at the foot: who, when, the words (it subscribes to every turret and panel, always: `GET /api/anc/panels?panel=all`). MATRIX → goes to the crosspoints |
| **M7887 Coms Line** ×8 | a coms line's (its own model no., not the console's M494; still addressed …/M494.n) receiver (what comes back) and transmitter (`wbs-coms-line1` …). The red screen at the top shows its name, else what it receives; a click names it on the QWERTY dot keyboard (T9 offers the lines' names and what they receive; kept in this browser; the name goes on its strips, the IFB lists and the MATRIX). Under it TALK and CUE LEVEL (the RX and TX lamps at their top right), NDI between them on LINE 1 … 4 (the NDI LINE preset, below; lit while the line's receiver is NDI RX n) and CUE (PROGRAM down the line); below, six intercom keys: one page of three of the nine cells (a cell per coms line and the ninth ALL, every other line at once), stepped by BACK and NEXT or a tap on the red name screen (KEYS 1-3, 4-6, 7-ALL, round again; the page of each line is kept in this browser). The upper key TALKs to that line, the lower LISTENs to it, the line's own cell white (PARTY above, TALK: the M451 down the line, below). BACK or NEXT glows when the page it goes to has a key that is in. A hold or a right click on a third of the red screen assigns that key. The page has a red name screen above and a masking-tape number strip under that follows the page; a click on a yellow cell writes your own label there (Enter keeps it, Escape leaves it; kept in this browser) |
| **M7880 Panel** ×8 | PANELS tabs: the wide line panel, PNL n, five modules wide, each part twice the size; its own receiver (`pnl<n>`), CUE input (`pnlcue<n>`) and transmit (`wbs-coms-pnl<n>`), with the keys of the M7887 on its own PNL n |
| **M755 Tally** ×8 | beside each turret: one big lamp (green: mic off; red: mic on; yellow: TALKBACK held) and FLICK (it blinks the lamp while held, three blinks at least). Its lamps are IS-07 tallies |
| **M7889 Headphone IFB** ×8 | the headphone interrupt, drawn in the Monitoring bucket after the M475As (`ComsView(el, { part: 'ifb' })`): a PROGRAM receiver; INTERRUPT ORDER, five inputs, each a red screen (click or right click assigns it: the buses, TALK, PROGRAM, the lines, the router's X67s) with a gate lamp lit while it is open, the first open one heard; how far the program goes DOWN while it talks (down in 10 ms, back in 0.5 s); the INTERRUPT lamp; a RETURN receiver (`ret<n>`, the talent's talkback) with its lamp. Out as `wbs-coms-ifb1` … `8`, two channels |
| **M712M Talk Matrix** ×2 (five wide each) | the 32ME's kind of screen: sources TALK, PROGRAM, LINE 1 … 8, PNL 1 … 8, STN 1 … 8 and, under ROUTER, the router's transmitters X67-1 … 6 (their keys in the API: `MXL67-1` … `MXL67-6`) down; destinations TB 1 … 4, LINE 1 … 8, PNL 1 … 8, STN 1 … 8, PARTY, IFB 1 … 8, AUX 1 … 4, ZONE 1 … 16 across, in groups; a lit cell is on, its send level in it. Click: on / off; wheel or drag: the level; double-click: 0 dB. PROGRAM's (cue) receiver under it |
| **M405F Test Meters** ×2 | two edgewise VUs each (the M466M / M467 movement), on any point of the intercom: a bus, a line's RX (what comes back) or TX (what goes down it), TALK, PROGRAM, the IFBs, the router's transmitters. The red screen over each says what it reads; a click picks (kept in this browser). 0 VU = −18 dBFS |
| **C303 Captioning** ×24 ([Captioner](https://github.com/WardBeckSystems/Captioner.WBSps.ca)) | The last module of each turret's bucket, after the M466M; CC PANELS and CC LINES tabs for the panels and the lines. Each has its own Whisper and its own process. Its remote, the **C304**, is a strip on the M7886 and the M7880: CAPTION, a lamp and the last words (user, 2026-12-16) |
| **M7886 Announcer Turret** ×8, each with its mic chain | TURRETS tabs, a bucket per turret: the turret (four wide; MIC ON / OFF, TALKBACK, SPEAKER and HEADSET levels, its mic picked at the RX lamp; DIM beside MIC ON: while its patched mic is open the speaker goes down by `dim_db`, -20 dB by default, in 10 ms, the headset does not, COMS#3) then its mic's processing, the insert buckets' own modules and DSP: **M467** gate → **M462B** EQ → **M466** compressor (its **M466M** meter beside it), ids `M467.41` / `M462B.41` / `M466.41` for TURRET 1 … `.48` for TURRET 8 (user, 2026-12-10: "turret then channel of processing for the microphone"). The Tap wires them by itself (`wire_chains`: the turret's raw mic out on `wbs-coms-stnin<n>`, each module fed by the one before, `/api/racks`; a module already receiving something is left alone) and hears the turret's mic from the M466's output (`wbs-rack-m466-4n`) while the chain runs, dry while it does not; each module's IN key is its bypass. `GET /api/coms` `stn[i].chain`, `stn[i].chain_live` |
| **M7003 MICROCOM III** (four wide) | the MicroCOM III Assignment Software of [Microcom-Simulator](https://github.com/WardBeckSystems/Microcom-Simulator) (submodule `Microcom-Simulator/`, `src/mc3`) on its 80 × 25 screen; click it to type (Alt+1 … Alt+0 = F1 … F10). Its matrix engine (150 productions × 64 ports, production n is venue n) runs in the Tap ([Microcom-Simulator](https://github.com/WardBeckSystems/Microcom-Simulator) `rust/`, `/api/microcom`: the software's WebSocket carried over HTTP, open / send / poll / close); without the Tap the simulator's own engine runs in this browser. The software's status panel says which ("Matrix Engine:") |

Each bus is an MXL flow (`wbs-coms-tb1` … `tb4`, `wbs-coms-party`) for the router and each receiver. The
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) does the audio (`rust/`). Rest the
pointer on a key, knob or cell to see its API call. Without the Tap, the modules show in colour with nothing lit. The
face polls and draws only while it is on screen.

After the super panels: a tab with the two halves of the MATRIX (← PANELS goes back), then one with the two test meters
and MICROCOM III.

Clone with `--recursive` (or `git submodule update --init`) for `Microcom-Simulator/`.

## API

| Call | Fields |
|---|---|
| `GET /api/coms` | Everything: the receivers, the keys, the crosspoints, the levels, the meters, the flows |
| `POST /api/coms` | `{rx: {op\|prod\|program\|line1…8\|pnl1…8\|stn1…8\|ifb1…8\|cue1…8\|pnlcue1…8\|ret1…8: flow}}` · `{op_talk\|prod_talk\|slate: bool}` · `{threshold_db: -40…0}` · `{level_db: -20…10}` · `{xp: {src, dst, on?, db?: -60…10}}` · `{all: bool}` · `{ifb: {n: 1…8, order?: [5 inputs], slot?: 1…5, input?, depth_db?: -40…0}}` · `{stn: {n: 1…8, mic?, talkback?, spk_db?\|hs_l_db?\|hs_r_db?: -60…10, dim_db?: -60…0}}` · `{ndi_line: {n: 1…4, on: bool, source?: NDI source}}` |

The Tap keeps the settings in `coms.json` beside its log. After a restart, every turret mic is OFF (its M755 lamp is green): MIC ON is saved but never restored, so a mic cannot go live with nobody at the turret. The levels, receivers and crosspoints come back as saved. A line that has no turret patched and no save keeps the default MIC ON.

A receiver refuses a flow that would feed back (COMS#2): a COMS output (`wbs-coms-…`), or for a turret's mic its own
chain's output, when it is the flow itself or anywhere up its signal path. The Tap walks the path through each of its
applications (`wbs_plugin::path::upstream`), for example a turret out on NDI TX and back in on NDI RX of this Tap.
Known limit: a loop through another machine (our NDI TX → a box elsewhere → our NDI RX) has no step on this Tap, so
the guard cannot see it; NDI connection metadata (NDI.WBSps.ca#3) can close it later.

**NDI LINE** (NDI.WBSps.ca#6, `rust/src/ndi_line.rs`): one push puts coms line n on NDI. ON: NDI TX n sends the line
(`src` = `wbs-coms-line<n>`, SEND on), NDI RX n is on (and takes `source` when it is given), and the line's receiver
takes NDI RX n (`wbs-ndi-rx<n>`). OFF: NDI TX n goes off if it still sends this line, and the line's receiver is
cleared if it still takes NDI RX n; NDI RX n keeps its source. COMS sets NDI only through the host (`/api/ndi`), so
NDI says how many slots it has (4: LINE 1 … 4). The loop guard checks the line's new receiver: when NDI RX n takes
our own NDI TX n the line would hear itself, so the POST is refused and NDI goes back as it was. An install that may
not transmit refuses it too (409 from NDI).

### Parameters

Each setting of the bucket is in the Tap's parameter registry (`rust/src/plugin.rs` `params()`,
`GET /api/params?module=coms`): `coms/talkback/op`, `coms/xp/talk/tb1/on`, `coms/ifb/2/order/1`, `coms/stn/3/mic`:
about 2,700, with each MATRIX crosspoint. Each is an NMOS IS-07 tally and an IS-12 object with the same path, and the
XTM's API card names it.

`GET /api/coms/talk` tells who talks now: `{"stn3": {"flow", "to": ["pnl1"], "air": true}}`. `air` is true while the turret's
MIC is ON; TALKBACK alone is not on the air. The C303s follow it.

## Build with it

The crate `wbs-coms` reads and checks a change with no engine and no Tap:

```rust
use wbs_coms::{body, flow_id};

let d = serde_json::json!({"xp": {"src": "TALK", "dst": "TB1", "on": true, "db": -6}});
let change = body::parse(d.as_object().unwrap()).unwrap();
let xp = change.xp.unwrap();
assert_eq!((xp.src.as_str(), xp.on, xp.db), ("TALK", Some(true), Some(-6.0)));
assert_eq!(flow_id(&xp.dst), "wbs-coms-tb1");
```

The same example is the documentation test at the top of `rust/src/lib.rs`. The crate uses the workspace of the
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap), so build it there:

```sh
cargo test -p wbs-coms
```

## Reuse it

- **From any program**: send `POST /api/coms` to the Tap. Each key, knob and crosspoint has a field (see API).
- **As a sound source**: each bus, line, panel, turret and IFB is an MXL flow with a fixed name (`wbs-coms-…`). Any
  receiver on the machine can take it.
- **In a Tap of your own**: add the crate to `[dependencies]` of `host/Cargo.toml`. The build finds its `plug()`, which
  registers the route, the devices and the parameters.
- **As a face**: `ComsView` in `web/index.ts` draws the bucket into one element: `new ComsView(element).build()`,
  or `new ComsView(element, { part: 'ifb' }).build()` for the IFBs. It needs the XTM around it (`src/modules`, `src/views/xtm/lib`).

## Files

The face and the engine are in one repository. `web/` is the XTM face, mounted in
[XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca) as `COMS.WBSps.ca/`. `rust/` is the
[Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap) plugin (crate `wbs-coms`, `/api/coms`),
mounted in the Tap as `modules/COMS.WBSps.ca/` and built in its workspace (it plugs into the Tap's `plugin/`
contract).

| File | Job |
|---|---|
| `rust/src/lib.rs` | The names of the matrix, the bucket's state, `GET`/`POST /api/coms` and the devices list |
| `rust/src/engine.rs` | The 48 kHz engine: the M451, the matrix, the turrets, the IFBs and the output flows |
| `rust/src/endpoint.rs` | The 24 endpoints (LINE 1-8, PANEL 1-8, TURRET 1-8): each one's receiver, A/B failover and turret mic chain, written to `wbs-coms-<slot>rx`. In a split Tap (`WBS_PROCESSES=racks`) each is its own process (`ward-beck-turret-3`, `ward-beck-panel-1`, `ward-beck-line-8`); in one process each is a thread `coms-<slot>`. Why: user, 2026-12-13: "Each turret and each panel ... should be a process". The matrix stays in one process: each mix needs all sources. |
| `rust/src/inputs.rs` | The receivers: an MXL flow or a sound card input (parec) |
| `rust/src/ndi_line.rs` | The NDI LINE preset: a line out on NDI TX n and back on NDI RX n, over `/api/ndi` |
| `rust/src/chain.rs` | The turrets' processing chains: their modules, their wiring over `/api/racks`, their output |
| `rust/src/store.rs` | The settings in `coms.json`, and the load of an old layout |
| `rust/src/plugin.rs` | The plugin for the Tap host: the route, the signal path and the parameters |
| `rust/build.rs` | Writes the plugin's endpoint catalogue |
| `web/index.ts` | The face: the modules of the bucket, their clicks and their lamps |
| `web/coms.ts` | The face's state: the poll of `GET /api/coms` and the `POST`s |
| `web/names.ts` | The names on the faces: the user's names, the zone names, the matrix groups |
| `web/test-points.ts` | The points that the TEST VUs read |
| `web/mc3.ts` | MICROCOM III: the screen and the venues |
| `web/mc3-socket.ts` | The WebSocket of the MICROCOM engine over the Tap's HTTP |
| `web/coms.css` | The face's styles: the MATRIX, the strips and the screen |
| `test/module-test.json` | The checks for `tools/module-test.mjs` (see [TEST.md](TEST.md)) |

The panel parts come from the XTM's `src/modules/insert-rack.ts`; the screens and the keyboard from its
`src/views/xtm/lib/` dot matrix; the chain faces (M462B, M466, M466M, M467) through the shell's
`src/modules/insert-faces.ts`.

## Licence

Licensed under the Apache License 2.0 (see LICENSE and NOTICE). © 2016 Tony Kuzub, contributor and maintainer.

Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
