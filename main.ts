import yamlText from "./config/config.yaml?raw";
import {
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  mountTaskApp,
  next_trial_id,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type ReducedTrialRow
} from "psyflow-web";

import { runTrial } from "./src/run_trial";
import { macroBlockOrder, makePhasePlans, phaseSeed, summarizeTrials } from "./src/utils";

type Settings = TaskSettings & Record<string, unknown>;
const TASK_ID = "H000093-pavlovian-to-instrumental-transfer";

const media: Record<string, string> = {
  m01: new URL("./assets/m01.png", import.meta.url).href,
  m02: new URL("./assets/m02.png", import.meta.url).href,
  m03: new URL("./assets/m03.png", import.meta.url).href,
  m04: new URL("./assets/m04.png", import.meta.url).href,
  m05: new URL("./assets/m05.png", import.meta.url).href,
  m06: new URL("./assets/m06.png", import.meta.url).href,
  m07: new URL("./assets/m07.png", import.meta.url).href,
  m08: new URL("./assets/m08.png", import.meta.url).href,
  m09: new URL("./assets/m09.png", import.meta.url).href,
  m10: new URL("./assets/m10.png", import.meta.url).href,
  m11: new URL("./assets/m11.png", import.meta.url).href,
  m12: new URL("./assets/m12.png", import.meta.url).href,
  tone_1: new URL("./assets/tone_1_262hz.wav", import.meta.url).href,
  tone_2: new URL("./assets/tone_2_330hz.wav", import.meta.url).href,
  tone_3: new URL("./assets/tone_3_392hz.wav", import.meta.url).href,
  tone_4: new URL("./assets/tone_4_523hz.wav", import.meta.url).href,
  tone_5: new URL("./assets/tone_5_659hz.wav", import.meta.url).href,
};

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  index: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: index, condition: id });
  const unit = trial.excludeFromReduced().unit(id).addStim(
    values
      ? (_snapshot, runtime) => stimBank.get_and_format(stimId, values(runtime.getReducedRows()))
      : stimBank.get(stimId)
  );
  set_trial_context(unit, {
    trial_id: id,
    phase: id,
    valid_keys: ["space"],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id },
    stim_id: stimId
  });
  unit.waitAndContinue({ keys: ["space"] });
  return trial.build();
}

function buildTrials(
  settings: Settings,
  stimBank: StimBank,
  subjectData: Record<string, string | number>
) {
  reset_trial_counter();
  const trials: CompiledTrial[] = [waitScreen(stimBank, "instruction", "instruction", -1)];
  const subjectId = subjectData.subject_id;
  const demo = settings.preview_mode === "demo";
  const schedule = demo ? { ...settings, instrumental_repetitions: 1, pavlovian_repetitions: 1,
    transfer_repetitions: 1, preview_transfer_mushrooms: 2 } : settings;
  let trialIndex = 0;
  let blockIndex = 0;
  macroBlockOrder(settings, subjectId).forEach((macroBlock, macroPosition) => {
    if (macroPosition > 0) {
      trials.push(waitScreen(stimBank, "macro_break", "macro_break", trialIndex - 1));
    }
    (settings.phase_order as unknown[]).map(String).forEach((phaseName) => {
      const phase = phaseName as "instrumental" | "pavlovian" | "transfer";
      const blockId = `${macroBlock}_${phase}`;
      trials.push(
        waitScreen(
          stimBank,
          `${blockId}_instruction`,
          `${phase}_${macroBlock}_instruction`,
          trialIndex - 1
        )
      );
      makePhasePlans(schedule, subjectId, macroBlock, phase).forEach((plan) => {
        const trial = new TrialBuilder({
          trial_id: next_trial_id(),
          block_id: blockId,
          trial_index: trialIndex,
          condition: plan.condition_id
        });
        trial.setTrialState("subject_id", subjectId);
        trial.setTrialState("run_mode", demo ? "demo" : "human");
        trial.setTrialState("plan_seed", Number(settings.random_seed));
        trial.setTrialState("schedule_seed", phaseSeed(settings, subjectId, macroBlock, phase));
        runTrial(trial, plan, { settings, stimBank, block_id: blockId, block_idx: blockIndex });
        trials.push(trial.build());
        trialIndex += 1;
      });
      blockIndex += 1;
    });
  });
  if (trialIndex !== (demo ? 44 : Number(settings.total_trials))) {
    throw new Error("PIT schedule and configured row counts differ");
  }
  trials.push(waitScreen(stimBank, "good_bye", "good_bye", trialIndex, (rows) => {
    const result = summarizeTrials(rows);
    return {
      instrumental_accuracy: `${(result.instrumentalAccuracy * 100).toFixed(1)}%`,
      query_missed: result.queryMissed,
      query_accuracy: result.queryAccuracy == null ? "--" : `${(result.queryAccuracy * 100).toFixed(1)}%`,
      approach_go_rate: `${(result.approachGoRate * 100).toFixed(1)}%`,
      withdrawal_go_rate: `${(result.withdrawalGoRate * 100).toFixed(1)}%`
    };
  }));
  return trials;
}

export async function main(root: HTMLElement) {
  const parsed = parsePsyflowConfig(yamlText, import.meta.url);
  await Promise.all(Object.entries(media).map(async ([id, url]) => {
    const spec = parsed.stim_config[id];
    if (spec.type === "image") {
      spec.image = url;
      const image = new Image();
      image.src = url;
      await image.decode();
    } else if (spec.type === "sound") {
      spec.file = url;
      const response = await fetch(url);
      if (!response.ok || (await response.arrayBuffer()).byteLength < 1024) throw new Error("Missing audio " + id);
    } else {
      throw new Error("Unexpected PIT stimulus type for " + id);
    }
  }));
  const settings = TaskSettings.from_dict(parsed.task_config) as Settings;
  settings.triggers = parsed.trigger_config;
  const stimBank = new StimBank(parsed.stim_config);
  return mountTaskApp({
    root,
    task_id: TASK_ID,
    task_name: "Pavlovian-to-Instrumental Transfer",
    task_description:
      "Browser companion to the canonical T000093 approach/withdrawal Pavlovian-to-Instrumental Transfer task.",
    settings,
    subInfo: new SubInfo(parsed.subform_config),
    stimBank,
    buildTrials: (subjectData) => buildTrials(settings, stimBank, subjectData)
  });
}

export default main;
