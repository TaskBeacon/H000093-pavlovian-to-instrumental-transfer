import { PythonRandom, type ReducedTrialRow } from "psyflow-web";

export interface TrialPlan {
  condition_id: string;
  stage: "instrumental" | "pavlovian" | "transfer";
  macro_block: "approach" | "withdrawal";
  trial_kind: "action" | "exposure" | "query";
  repetition: number;
  mushroom_id: string;
  mushroom_value: "good" | "bad" | "";
  correct_action: "go" | "nogo" | "";
  cue_id: string;
  cue_value: number | null;
  query_left_id: string;
  query_left_value: number | null;
  query_right_id: string;
  query_right_value: number | null;
}

type Settings = Record<string, unknown>;

const emptyPlan = (): Omit<TrialPlan, "condition_id" | "stage" | "macro_block" | "trial_kind" | "repetition"> => ({
  mushroom_id: "",
  mushroom_value: "",
  correct_action: "",
  cue_id: "",
  cue_value: null,
  query_left_id: "",
  query_left_value: null,
  query_right_id: "",
  query_right_value: null
});

function subjectNumber(subjectId: unknown, fallback: number): number {
  const digits = String(subjectId ?? "").replace(/\D/g, "");
  return digits ? Number(digits) : fallback;
}

function rotate<T>(values: T[], offset: number): T[] {
  if (!values.length) return [];
  const index = ((Math.trunc(offset) % values.length) + values.length) % values.length;
  return [...values.slice(index), ...values.slice(0, index)];
}

export function macroBlockOrder(settings: Settings, subjectId: unknown): Array<"approach" | "withdrawal"> {
  const order = (settings.macro_blocks as unknown[]).map(String) as Array<"approach" | "withdrawal">;
  return subjectNumber(subjectId, Number(settings.random_seed)) % 2 ? order : [...order].reverse();
}

export function buildMushroomMap(
  settings: Settings,
  subjectId: unknown,
  macroBlock: "approach" | "withdrawal"
) {
  const allIds = (settings.mushroom_ids as unknown[]).map(String);
  if (allIds.length !== 12 || new Set(allIds).size !== 12) throw new Error("Expected twelve distinct mushrooms");
  const offset = subjectNumber(subjectId, Number(settings.random_seed)) % allIds.length;
  const rotated = rotate(allIds, offset);
  const pool = macroBlock === "approach" ? rotated.slice(0, 6) : rotated.slice(6, 12);
  return pool.map((mushroom_id, index) => {
    const mushroom_value = index < 3 ? "good" : "bad";
    const correct_action =
      (macroBlock === "approach" && mushroom_value === "good") ||
      (macroBlock === "withdrawal" && mushroom_value === "bad")
        ? "go"
        : "nogo";
    return { mushroom_id, mushroom_value, correct_action } as const;
  });
}

export function buildCueMap(
  settings: Settings,
  subjectId: unknown,
  macroBlock: "approach" | "withdrawal"
) {
  const cueIds = Object.keys(settings.cue_patterns as Record<string, unknown>);
  const macroOffset = macroBlock === "approach" ? 0 : 2;
  const rotated = rotate(
    cueIds,
    subjectNumber(subjectId, Number(settings.random_seed)) + macroOffset
  );
  const values = (settings.pavlovian_values as unknown[]).map(Number);
  if (cueIds.length !== 5 || [...values].sort((a,b) => a-b).join(",") !== "-100,-10,0,10,100") {
    throw new Error("Five distinct cues and all five PIT values are required");
  }
  return rotated.map((cue_id, index) => ({ cue_id, cue_value: values[index] }));
}

function queryPlan(
  macroBlock: "approach" | "withdrawal",
  left: {cue_id:string; cue_value:number},
  right: {cue_id:string; cue_value:number},
  queryIndex: number
): TrialPlan {
  return {
    ...emptyPlan(),
    condition_id: `pavlovian_${macroBlock}`,
    stage: "pavlovian",
    macro_block: macroBlock,
    trial_kind: "query",
    repetition: queryIndex + 1,
    query_left_id: left.cue_id,
    query_left_value: left.cue_value,
    query_right_id: right.cue_id,
    query_right_value: right.cue_value
  };
}

export function phaseSeed(settings: Settings, subjectId: unknown, macroBlock: string, phase: string) {
  const participant = subjectNumber(subjectId, Number(settings.random_seed));
  const phaseIndex = ["instrumental", "pavlovian", "transfer"].indexOf(phase);
  const macroIndex = ["approach", "withdrawal"].indexOf(macroBlock);
  return Number(settings.random_seed) + participant * 17 + macroIndex * 1009 + phaseIndex * 101;
}

export function makePhasePlans(
  settings: Settings,
  subjectId: unknown,
  macroBlock: "approach" | "withdrawal",
  phase: "instrumental" | "pavlovian" | "transfer"
): TrialPlan[] {
  const rng = new PythonRandom(phaseSeed(settings, subjectId, macroBlock, phase));
  const mushrooms = buildMushroomMap(settings, subjectId, macroBlock);
  const cues = buildCueMap(settings, subjectId, macroBlock);

  if (phase === "instrumental") {
    const plans: TrialPlan[] = [];
    for (let repetition = 1; repetition <= Number(settings.instrumental_repetitions); repetition += 1) {
      mushrooms.forEach((mushroom) => plans.push({
        ...emptyPlan(),
        condition_id: `instrumental_${macroBlock}`,
        stage: "instrumental",
        macro_block: macroBlock,
        trial_kind: "action",
        repetition,
        ...mushroom
      }));
    }
    return rng.shuffle(plans);
  }

  if (phase === "pavlovian") {
    const exposures: TrialPlan[] = [];
    for (let repetition = 1; repetition <= Number(settings.pavlovian_repetitions); repetition += 1) {
      cues.forEach((cue) => exposures.push({
        ...emptyPlan(),
        condition_id: `pavlovian_${macroBlock}`,
        stage: "pavlovian",
        macro_block: macroBlock,
        trial_kind: "exposure",
        repetition,
        ...cue
      }));
    }
    // The first query must follow at least one exposure of every cue.
    const first = rng.shuffle(exposures.slice(0, 5));
    const rest = rng.shuffle(exposures.slice(5));
    const plans: TrialPlan[] = [];
    const interval = Number(settings.pavlovian_query_every);
    if (interval !== 5) throw new Error("PIT requires a query after every five exposures");
    const pairs = rng.shuffle(cues.flatMap(left => cues.filter(right => right !== left).map(right => [left, right])));
    let queryIndex = 0;
    [...first, ...rest].forEach((exposure, index) => {
      plans.push(exposure);
      if ((index + 1) % interval === 0) {
        const [left, right] = pairs[queryIndex % pairs.length];
        plans.push(queryPlan(macroBlock, left, right, queryIndex));
        queryIndex += 1;
      }
    });
    return plans;
  }

  const plans: TrialPlan[] = [];
  const count = Number(settings.preview_transfer_mushrooms ?? 6);
  if (![2,4,6].includes(count)) throw new Error("Transfer preview must have equal good and bad counts");
  const transfer = [...mushrooms.slice(0, count/2), ...mushrooms.slice(3, 3+count/2)];
  for (let repetition = 1; repetition <= Number(settings.transfer_repetitions); repetition += 1) {
    transfer.forEach((mushroom) => cues.forEach((cue) => plans.push({
      ...emptyPlan(),
      condition_id: `transfer_${macroBlock}`,
      stage: "transfer",
      macro_block: macroBlock,
      trial_kind: "action",
      repetition,
      ...mushroom,
      ...cue
    })));
  }
  return rng.shuffle(plans);
}

export function cuePattern(settings: Settings, cueId: string): string {
  return String((settings.cue_patterns as Record<string, unknown>)[cueId]);
}

export function cueToneId(settings: Settings, cueId: string): string {
  return String((settings.cue_tones as Record<string, unknown>)[cueId]);
}

export function summarizeTrials(rows: ReducedTrialRow[]) {
  const instrumental = rows.filter((row) => row.stage === "instrumental");
  const queries = rows.filter((row) => row.trial_kind === "query");
  const transfer = rows.filter((row) => row.stage === "transfer");
  const instrumentalAccuracy = instrumental.length
    ? instrumental.filter((row) => Boolean(row.correct)).length / instrumental.length
    : 0;
  const answeredQueries = queries.filter((row) => Boolean(row.choice_action));
  const queryAccuracy = answeredQueries.length
    ? answeredQueries.filter((row) => Boolean(row.correct)).length / answeredQueries.length
    : null;
  const goRate = (macroBlock: string) => {
    const selected = transfer.filter((row) => row.macro_block === macroBlock);
    return selected.length
      ? selected.filter((row) => row.choice_action === "go").length / selected.length
      : 0;
  };
  return {
    instrumentalAccuracy,
    queryAccuracy,
    queryMissed: queries.length - answeredQueries.length,
    approachGoRate: goRate("approach"),
    withdrawalGoRate: goRate("withdrawal")
  };
}
