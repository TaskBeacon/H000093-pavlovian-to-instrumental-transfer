import {
  set_trial_context,
  type StimBank,
  type TaskSettings,
  type TrialBuilder,
  type TrialSnapshot
} from "psyflow-web";

import { cuePattern, cueToneId, type TrialPlan } from "./utils";

type Settings = TaskSettings & Record<string, unknown>;

function triggerMap(settings: Settings): Record<string, number> {
  const raw = settings.triggers as Record<string, unknown> | undefined;
  const nested = raw?.map;
  return (nested && typeof nested === "object" ? nested : raw ?? {}) as Record<string, number>;
}

function responseOf(snapshot: TrialSnapshot, label: string): string | null {
  const response = snapshot.units[label]?.response;
  return typeof response === "string" && response ? response : null;
}

function actionChoice(snapshot: TrialSnapshot, phase: string): "go" | "nogo" {
  return responseOf(snapshot, phase) ? "go" : "nogo";
}

function actionCorrect(snapshot: TrialSnapshot, phase: string, plan: TrialPlan): boolean {
  return actionChoice(snapshot, phase) === plan.correct_action;
}

function actionStimuli(stimBank: StimBank, plan: TrialPlan) {
  const frame = plan.macro_block === "approach" ? "approach_frame" : "withdrawal_frame";
  const heading = plan.macro_block === "approach" ? "approach_heading" : "withdrawal_heading";
  const stimuli = [stimBank.get(heading), stimBank.get(frame), stimBank.get(plan.mushroom_id)];
  if (plan.macro_block === "withdrawal") stimuli.push(stimBank.get("discard_label"));
  return stimuli;
}

function cueStimuli(stimBank: StimBank, settings: Settings, cueId: string) {
  return [
    stimBank.get_and_format("cue_center", { pattern: cuePattern(settings, cueId) }),
    stimBank.get(cueToneId(settings, cueId))
  ];
}

function outcomeStimulus(stimBank: StimBank, value: number) {
  if (value > 0) return stimBank.get_and_format("outcome_gain", { points: Math.abs(value) });
  if (value < 0) return stimBank.get_and_format("outcome_loss", { points: Math.abs(value) });
  return stimBank.get("outcome_zero");
}

function outcomeTrigger(triggers: Record<string, number>, value: number) {
  const token: Record<number, string> = { 100: "pos100", 10: "pos10", 0: "zero", [-10]: "neg10", [-100]: "neg100" };
  return triggers[`pavlovian_outcome_${token[value]}`];
}

function factors(plan: TrialPlan, blockIdx: number) {
  return { ...plan, block_idx: blockIdx };
}

export function runTrial(
  trial: TrialBuilder,
  plan: TrialPlan,
  options: { settings: Settings; stimBank: StimBank; block_id: string; block_idx: number }
): TrialBuilder {
  const { settings, stimBank, block_id, block_idx } = options;
  const triggers = triggerMap(settings);
  const taskFactors = factors(plan, block_idx);
  Object.entries(taskFactors).forEach(([key, value]) => trial.setTrialState(key, value));

  const context = (unit: any, phase: string, deadline: number, keys: string[], stimId: string) =>
    set_trial_context(unit, {
      trial_id: trial.trial_id,
      phase,
      deadline_s: deadline,
      valid_keys: keys,
      block_id,
      condition_id: plan.condition_id,
      task_factors: { ...taskFactors, runtime_phase: phase },
      stim_id: stimId
    });

  if (plan.stage === "instrumental" || plan.stage === "transfer") {
    const goKey = String(settings.go_key);
    const phase = plan.stage === "instrumental" ? "instrumental_choice" : "transfer_choice";
    const onset = plan.stage === "instrumental" ? "instrumental_action" : "transfer_action";
    const visible =
      plan.stage === "transfer"
        ? [...cueStimuli(stimBank, settings, plan.cue_id), ...actionStimuli(stimBank, plan)]
        : actionStimuli(stimBank, plan);
    const action = trial.unit(phase).addStim(...visible);
    context(
      action,
      phase,
      Number(settings.action_window),
      [goKey],
      plan.stage === "transfer" ? `${plan.cue_id}+${plan.mushroom_id}` : plan.mushroom_id
    );
    action.captureResponse({
      keys: [goKey],
      duration: Number(settings.action_window),
      onset_trigger: triggers[onset],
      response_trigger: { [goKey]: triggers.go_response },
      timeout_trigger: triggers.nogo_response,
      terminate_on_response: true
    });

    if (plan.stage === "instrumental") {
      const feedback = trial.unit("instrumental_feedback").addStim((snapshot) => {
        const correct = actionCorrect(snapshot, phase, plan);
        const points = Number(correct ? settings.instrumental_reward : settings.instrumental_punishment);
        return stimBank.get_and_format(correct ? "feedback_correct" : "feedback_wrong",
          { points: points >= 0 ? "+" + points : String(points) });
      });
      context(
        feedback,
        "instrumental_feedback",
        Number(settings.outcome_duration),
        [],
        "instrumental_feedback"
      );
      feedback.show({
        duration: Number(settings.outcome_duration),
        onset_trigger: (snapshot) =>
          triggers[actionCorrect(snapshot, phase, plan) ? "feedback_correct" : "feedback_wrong"]
      });
    }
  } else if (plan.trial_kind === "exposure") {
    const cue = trial.unit("pavlovian_cue").addStim(...cueStimuli(stimBank, settings, plan.cue_id));
    context(
      cue,
      "pavlovian_cue",
      Number(settings.pavlovian_cue_duration),
      [],
      plan.cue_id
    );
    cue.show({ duration: Number(settings.pavlovian_cue_duration), onset_trigger: triggers.pavlovian_cue });

    const value = Number(plan.cue_value);
    const outcome = trial.unit("pavlovian_outcome").addStim(outcomeStimulus(stimBank, value));
    context(outcome, "pavlovian_outcome", Number(settings.outcome_duration), [], `outcome_${value}`);
    outcome.show({
      duration: Number(settings.outcome_duration),
      onset_trigger: outcomeTrigger(triggers, value)
    });
  } else {
    const [leftKey, rightKey] = (settings.query_keys as unknown[]).map(String);
    const query = trial.unit("pavlovian_query").addStim(
      stimBank.get_and_format("cue_left", { pattern: cuePattern(settings, plan.query_left_id) }),
      stimBank.get_and_format("cue_right", { pattern: cuePattern(settings, plan.query_right_id) }),
      stimBank.get("query_prompt")
    );
    context(
      query,
      "pavlovian_query",
      Number(settings.query_window),
      [leftKey, rightKey],
      `${plan.query_left_id}|${plan.query_right_id}`
    );
    query.captureResponse({
      keys: [leftKey, rightKey],
      correct_keys: [
        Number(plan.query_left_value) > Number(plan.query_right_value) ? leftKey : rightKey
      ],
      duration: Number(settings.query_window),
      onset_trigger: triggers.pavlovian_query,
      response_trigger: { [leftKey]: triggers.query_left, [rightKey]: triggers.query_right },
      timeout_trigger: triggers.query_timeout,
      terminate_on_response: true
    });
  }

  const iti = trial.unit("iti").addStim(stimBank.get("fixation"));
  context(iti, "iti", Number(settings.iti_duration), [], "fixation");
  iti.show({ duration: Number(settings.iti_duration), onset_trigger: triggers.iti });

  trial.finalize((snapshot, _runtime, helpers) => {
    helpers.setTrialState("timed_out", plan.trial_kind === "query" && !responseOf(snapshot, "pavlovian_query"));
    if (plan.stage === "instrumental" || plan.stage === "transfer") {
      const phase = plan.stage === "instrumental" ? "instrumental_choice" : "transfer_choice";
      const response = responseOf(snapshot, phase);
      const choice = response ? "go" : "nogo";
      const correct = choice === plan.correct_action;
      helpers.setTrialState("response_key", response ?? "");
      helpers.setTrialState("response_rt", response ? snapshot.units[phase]?.rt ?? null : null);
      helpers.setTrialState("choice_action", choice);
      helpers.setTrialState("correct", correct);
      helpers.setTrialState("response_correct", correct);
      helpers.setTrialState(
        "feedback_points",
        plan.stage === "instrumental"
          ? correct
            ? Number(settings.instrumental_reward)
            : Number(settings.instrumental_punishment)
          : null
      );
    } else if (plan.trial_kind === "exposure") {
      helpers.setTrialState("response_key", "");
      helpers.setTrialState("response_rt", null);
      helpers.setTrialState("choice_action", "observe");
      helpers.setTrialState("correct", null);
      helpers.setTrialState("response_correct", null);
      helpers.setTrialState("feedback_points", Number(plan.cue_value));
    } else {
      const [leftKey, rightKey] = (settings.query_keys as unknown[]).map(String);
      const response = responseOf(snapshot, "pavlovian_query");
      const choice = response === leftKey ? "left" : response === rightKey ? "right" : "";
      const correctSide =
        Number(plan.query_left_value) > Number(plan.query_right_value) ? "left" : "right";
      helpers.setTrialState("response_key", response ?? "");
      helpers.setTrialState("response_rt", response ? snapshot.units.pavlovian_query?.rt ?? null : null);
      helpers.setTrialState("choice_action", choice);
      helpers.setTrialState("correct", choice ? choice === correctSide : null);
      helpers.setTrialState("response_correct", choice ? choice === correctSide : null);
      helpers.setTrialState("feedback_points", null);
    }
  });
  return trial;
}

export { runTrial as run_trial };
export default runTrial;
