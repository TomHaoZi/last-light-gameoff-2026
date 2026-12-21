# LAST LIGHT · West Line / 西楼占线 · 3.0.0-rc.55

[Play on itch.io](https://tomhao.itch.io/last-light) · [Release](https://github.com/TomHaoZi/last-light-gameoff-2026/releases/tag/v3.0.0-rc.55) · [Archive manifest](evidence/rc55/package-manifest.json)

At 17:59 two sisters try to call each other. Both lines are busy. Twelve years later, the switchboard still remembers. The extensions, the missing entry in Gary’s record and the last window tie the journal to both endings.

**West Line** is an original Web Audio score. Two metallic voices drift apart over a slow industrial pedal. Switching to night bends the sounding notes down 320 cents over 2.1 seconds. The red archive sinks to −470 cents relative to day. The boiler, office and roof have different tonal centres. The phase bend affects the score, not voices or footsteps. Chase and film cues remain independent. No external music or new speech recording is required. Existing English dialogue includes disclosed synthetic stock voices.

**Also included since RC53:** the watch interface and chapter art, physical lift landing protection, mobile floor selection, jump and momentum fixes, and extended endings in both editions. First person: 7 and 11 shots. Classic: 5 and 6 beats.

## Verification scope

- `npm test`: 415 passed. `npm run check`: 269 modules. `npm run test:jumps`: 106 passed.
- [132-second stereo render](evidence/rc55/score.json): finite samples, no clipping. Reproduce with `node scripts/render-west-line.mjs West-Line.wav`. The preview alone is level-boosted. This is a numerical test, not a listening sign-off.
- Four [fresh campaign results](evidence/rc55/ending-routes.json) cover the ending revision **before** the new score. RC55 archive checks cover launching each edition and changing phase, not four new end-to-end runs. Device emulation is not physical handset acceptance.
- Build with `npm ci` and `npm run package`. The combined ZIP opens in 3D; Classic is available on the title screen. The unpublished RC54 archive is not this build.
