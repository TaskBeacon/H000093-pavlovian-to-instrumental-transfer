# Pavlovian-to-Instrumental Transfer — Web

Browser-native companion to canonical `T000093-pavlovian-to-instrumental-transfer`, implemented for the shared `psyflow-web` runner.

The port preserves the full approach/withdrawal protocol: two participant-counterbalanced macro-blocks, each containing 60 instrumental trials, 100 Pavlovian cue exposures plus 20 every-fifth cue queries, and 60 extinction transfer trials. Across both macro-blocks, the task therefore contains the same 480 logical trials as the Python source.

Instrumental and transfer actions use `SPACE` for go and a 1.5 s non-response for no-go. Instrumental feedback is deterministic (`+20` correct, `−20` incorrect); transfer feedback remains hidden. The five compound pattern-and-tone cues preserve values `+100`, `+10`, `0`, `−10`, and `−100`, with `F`/`J` higher-value queries and the same participant-dependent cue/mushroom counterbalancing.

The stage order, response windows, valid keys, trial fields, summary statistics, and condition balances match the canonical task. Web-only shell differences are limited to browser-event triggers and shared-runner registration, export, fullscreen, cursor, and force-quit behavior. Only the demo reduces the plan to 44 trials. Each macro-block uses six instrumental actions, five exposures, one query and a transfer grid of two opposite-contingency mushrooms by five cues. Stage durations match the formal protocol.

### Reproducibility and materials

The first five exposures in each macro-block introduce all five cues in shuffled order. The remaining 95 exposures are shuffled together. The 20 queries randomly permute all ordered pairs of different cues, giving ten more-valuable-left and ten more-valuable-right answers. This is a local balancing decision. Old runs used a five-pair cycle and could test a cue before its introduction. Do not pool the two schedules without accounting for version.

The twelve mushroom PNGs replace colored glyphs. Selection depends on the participant number, so no picture has an intrinsic correct answer. See [asset provenance](assets/README.md). Recognizability and perceived value have not been tested with participants.

Each exported row includes `subject_id`, `run_mode`, `plan_seed` and the phase-specific `schedule_seed`. A withheld action is `nogo` with no RT and `timed_out=false`. A missed cue query has an empty choice, no correctness or RT, and `timed_out=true`. The summary reports query accuracy over answered queries only, displays `--` if none were answered, and gives the number missed. Analyze transfer by `macro_block` and `cue_value` using all action trials for go rate and only actual go responses for latency. Transfer has no `feedback_points`.


The notify workflow expects `TASKBEACON_ORG_DISPATCH_TOKEN` to have access to `TaskBeacon/psyflow-web` with **Contents: Read and write** permission. TaskBeacon organization approval may also be required.

## Validation

Run task-local checks from `psyflow-web`:

```powershell
npx tsc --noEmit -p ..\H000093-pavlovian-to-instrumental-transfer\tsconfig.json
taps-validate ..\H000093-pavlovian-to-instrumental-transfer --contracts-root ..\taps\contracts\v0.2.0
```

The formal task contract and local validation scope are recorded in `transfer_node.md`.
