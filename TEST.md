# Test: INTERCOM (COMS)

The talk buses: M451 talkback, eight M7887 coms lines, the IFBs, the MATRIX, two test VUs and MICROCOM III.

## Automated

From the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca), where this repo is a submodule):

```sh
node tools/module-test.mjs COMS.WBSps.ca
```

It runs what [test/module-test.json](test/module-test.json) lists:

- links: every link in this repo's Markdown and HTML resolves, files tracked by git, `#anchors` on their headings
- rust: `cargo test` of `wbs-coms` in the Audio Tap's checkout
- browser: the XTM built and opened headless, INTERCOM pressed: at least 10 modules; M451, M7887, MATRIX shown; no part spilling out of a module, no script error
- browser: the XTM built and opened headless, MONITORING → IFB pressed: at least 8 modules; IFB 1, IFB 8 shown; no part spilling out of a module, no script error
- api (when the Tap answers on :8467, GET only): `/api/coms`, `/api/microcom` answer 200 JSON with the listed keys

Exit 0: every part passed or was skipped. A failure says why under the summary table; the screenshot is in the scratch folder.

## By hand

Start the Audio Tap (`http://localhost:8467`) and open the XTM.

1. Open INTERCOM. Pick the OPERATOR mic on the M451; hold TB 1: the operator is heard on talkback bus 1 (its bar moves), ALL sends to every bus.
2. Press SLATE: the 25 Hz slate tone goes out 20 dB under nominal.
3. On an M7887 click the red screen, type a name on the dot keyboard, Enter: the name shows on its strips, the IFB lists and the MATRIX.
4. Press TALK to another line's cell: the RX / TX lamps light; LISTEN hears it.
5. On the MATRIX click a cell: on / off; wheel: its level; double-click: 0 dB.
6. Open MONITORING → IFB. Assign an INTERRUPT ORDER input; talk on it: the gate lamp and INTERRUPT light and the program dips.
7. On the second tab click MICROCOM III and type (Alt+1 … Alt+0 = F1 … F10); the status panel says which Matrix Engine runs.

## Links

[.github/workflows/links.yml](.github/workflows/links.yml) checks every Markdown link on each push, pull request and weekly
(two at a time; a 429 counts as fine). Outside links from here: add `--external` to the command above.
