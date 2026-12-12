# T000093 -> H000093 Transfer Audit

## Canonical Source

`T000093-pavlovian-to-instrumental-transfer` is canonical. The web version is a browser-native re-authoring of its stable `taskbeacon.yaml`, `main.py`, `config/config.yaml`, `src/run_trial.py`, and `src/utils.py`.

## Formal protocol alignment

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

- Demo mode uses the desktop diagnostic count of 44. Formal mode retains 480 rows.

- Serial trigger transport is replaced by the shared runner's `browser_event` driver.
- Registration, fullscreen, cursor behavior, force quit, and CSV export are owned by `psyflow-web`.
- PsychoPy `TextBox2` stimuli are rendered through the shared web StimBank primitives; participant-facing text, layout intent, and contingency semantics remain config-first.
- The 44-row demonstration retains all stages, action contingencies and cue values.

## Data Contract

Each reduced task row retains `condition_id`, `stage`, `macro_block`, `trial_kind`, `repetition`, mushroom/cue/query identities and values, `correct_action`, `response_key`, `response_rt`, `choice_action`, `correct`, and `feedback_points`. These fields support the same primary comparison of transfer go probability and reaction time across cue values, separately for approach and withdrawal.

## Validation

tests/pit.test.ts checks the 480-row plan against the Python sequence digest for participant 101, the first five exposures, query-pair balance, the short transfer grid and missing-query scoring. The web entry point resolves each of the 12 PNGs and 5 WAVs as a static bundle asset. Browser verification of this revision uses the built-in 44-row demo. These checks cannot establish physical audiovisual synchrony or participant recognition.

## Integration

`.github/workflows/notify-psyflow-web.yml` is included. It targets `TaskBeacon/psyflow-web` with `event_type: html-task-updated` and expects `TASKBEACON_ORG_DISPATCH_TOKEN` with **Contents: Read and write** access.
