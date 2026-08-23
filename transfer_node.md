# T000093 -> H000093 Transfer Audit

## Canonical Source

`T000093-pavlovian-to-instrumental-transfer` is canonical. The web version is a browser-native re-authoring of its stable `taskbeacon.yaml`, `main.py`, `config/config.yaml`, `src/run_trial.py`, and `src/utils.py`.

## Alignment Matrix

| Contract | Python canonical | Web port | Status |
|---|---|---|---|
| Identity | T000093 / `pavlovian-to-instrumental-transfer` | H000093 / same slug and title | aligned |
| Macro-blocks | approach and withdrawal, participant-parity order | same | aligned |
| Phase order | instrumental → Pavlovian → transfer in each macro-block | same | aligned |
| Counts | 240 logical trials per macro-block; 480 total | same exact counts | aligned |
| Instrumental balance | 6 mushrooms × 10 repetitions; 3 good and 3 bad | same | aligned |
| Pavlovian balance | 5 cues × 20 exposures; query after every fifth exposure | same | aligned |
| Transfer balance | 6 mushrooms × 5 cues × 2 repetitions | same | aligned |
| Mushroom mapping | participant rotation; disjoint six-item pools | same | aligned |
| Cue mapping | participant/macro rotation over values +100/+10/0/−10/−100 | same | aligned |
| Randomization | Python MT shuffle with seed `93093 + participant×17 + macro×1009 + phase×101` | shared `PythonRandom`, same formula and shuffle semantics | aligned |
| Action response | SPACE = go; timeout = no-go; 1.5 s | same | aligned |
| Instrumental feedback | correct +20 / wrong −20 for 1.5 s | same | aligned |
| Pavlovian exposure | pattern + tone 1.0 s → outcome 1.5 s | same | aligned |
| Cue query | F left / J right; 2.5 s; no feedback | same | aligned |
| Transfer | cue + tone + mushroom/action frame; no feedback | same | aligned |
| ITI | fixation 0.5 s | same | aligned |
| Summary | instrumental/query accuracy; approach/withdrawal transfer go rate | same | aligned |
| Reduced row | one row per logical action/exposure/query trial | same | aligned |

## Intentional Web-Only Differences

- Serial trigger transport is replaced by the shared runner's `browser_event` driver.
- Registration, fullscreen, cursor behavior, force quit, and CSV export are owned by `psyflow-web`.
- PsychoPy `TextBox2` stimuli are rendered through the shared web StimBank primitives; participant-facing text, layout intent, and contingency semantics remain config-first.
- No preview reductions are used: block count, trial count, balance, timing, and scoring remain canonical.

## Data Contract

Each reduced task row retains `condition_id`, `stage`, `macro_block`, `trial_kind`, `repetition`, mushroom/cue/query identities and values, `correct_action`, `response_key`, `response_rt`, `choice_action`, `correct`, and `feedback_points`. These fields support the same primary comparison of transfer go probability and reaction time across cue values, separately for approach and withdrawal.

## Validation

- Task-local TypeScript compilation: PASS (`tsc --noEmit`).
- TAPS web contract validation v0.2.0: PASS (5 checks, 0 warnings, 0 failures).
- Shared manifest: PASS; H000093 is discovered with the canonical slug, title, repository URL, and run URL.
- Shared production build: PASS; Vite compiled the H000093 source, config, and five WAV cues into the production bundle.
- Shared count guard: PASS for H000093 (`total_blocks`, `total_trials`, and `trial_per_block` equal T000093).
- Browser execution: PASS for catalog selection, participant registration, Chinese instructions, go response/feedback, no-go timeout, complete instrumental/Pavlovian/query/transfer coverage, reduced-row semantics, and CSV export. The isolated Playwright gate used network-only preview reductions and asserted 92 mechanism-complete rows (12 instrumental, 10 query, 60 transfer), both `go` and `nogo`, and the filename `H000093-pavlovian-to-instrumental-transfer_reduced.csv`.
- Repository-wide authoring guard: H000093's no-direct-jsPsych and count checks pass. Two aggregate identity/source-contract cases are presently interrupted by a separately incomplete `H000090-retrieval-induced-forgetting` folder missing its `taskbeacon.yaml`; this is outside H000093.

## Integration

`.github/workflows/notify-psyflow-web.yml` is included. It targets `TaskBeacon/psyflow-web` with `event_type: html-task-updated` and expects `TASKBEACON_ORG_DISPATCH_TOKEN` with **Contents: Read and write** access.
