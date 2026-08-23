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
import { macroBlockOrder, makePhasePlans, summarizeTrials } from "./src/utils";

type Settings = TaskSettings & Record<string, unknown>;
const TASK_ID = "H000093-pavlovian-to-instrumental-transfer";

async function loadText(url: URL, label: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${label}`);
  return response.text();
}

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  index: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: index, condition: id });
  const unit = trial.unit(id).addStim(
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
      makePhasePlans(settings, subjectId, macroBlock, phase).forEach((plan) => {
        const trial = new TrialBuilder({
          trial_id: next_trial_id(),
          block_id: blockId,
          trial_index: trialIndex,
          condition: plan.condition_id
        });
        runTrial(trial, plan, { settings, stimBank, block_id: blockId, block_idx: blockIndex });
        trials.push(trial.build());
        trialIndex += 1;
      });
      blockIndex += 1;
    });
  });
  trials.push(waitScreen(stimBank, "good_bye", "good_bye", trialIndex, (rows) => {
    const result = summarizeTrials(rows);
    return {
      instrumental_accuracy: `${(result.instrumentalAccuracy * 100).toFixed(1)}%`,
      query_accuracy: `${(result.queryAccuracy * 100).toFixed(1)}%`,
      approach_go_rate: `${(result.approachGoRate * 100).toFixed(1)}%`,
      withdrawal_go_rate: `${(result.withdrawalGoRate * 100).toFixed(1)}%`
    };
  }));
  return trials;
}

export async function main(root: HTMLElement) {
  const yamlText = await loadText(
    new URL("./config/config.yaml", import.meta.url),
    "./config/config.yaml"
  );
  const parsed = parsePsyflowConfig(yamlText, import.meta.url);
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
