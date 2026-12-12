import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { parsePsyflowConfig, type ReducedTrialRow } from "psyflow-web";
import yamlText from "../config/config.yaml?raw";
import { buildMushroomMap, macroBlockOrder, makePhasePlans, summarizeTrials } from "../src/utils";

const cfg = parsePsyflowConfig(yamlText, import.meta.url).task_config;
const phases = ["instrumental", "pavlovian", "transfer"] as const;

it("matches the full native plan with disjoint mushroom pools", () => {
  const macros = macroBlockOrder(cfg, 101);
  expect(macroBlockOrder(cfg, 102)).toEqual([...macros].reverse());
  const ids = macros.flatMap(m => buildMushroomMap(cfg, 101, m).map(p => p.mushroom_id));
  expect(new Set(ids).size).toBe(12);
  const plans = macros.flatMap(m => phases.flatMap(phase => makePhasePlans(cfg, 101, m, phase)));
  expect(plans).toHaveLength(480);
  const sequence = plans.map(p => [p.condition_id, p.mushroom_id, p.cue_id, p.query_left_id,
    p.query_right_id, p.correct_action, p.repetition].join(":")).join("|");
  expect(createHash("sha256").update(sequence).digest("hex")).toBe("f6c80aa9ef5c0273a99f6c4ed5909790769598599f60614f44e00ff23e09768a");
});

it("teaches every cue before the first query and balances query side", () => {
  const rows = makePhasePlans(cfg, 102, "withdrawal", "pavlovian");
  expect(new Set(rows.slice(0,5).map(p => p.cue_id)).size).toBe(5);
  const queries = rows.filter(p => p.trial_kind === "query");
  expect(new Set(queries.map(p => p.query_left_id + p.query_right_id)).size).toBe(20);
  expect(queries.filter(p => Number(p.query_left_value) > Number(p.query_right_value))).toHaveLength(10);
});

it("preserves value balance in the short transfer grid", () => {
  const short = {...cfg, transfer_repetitions: 1, preview_transfer_mushrooms: 2};
  const rows = makePhasePlans(short, 999, "approach", "transfer");
  expect(rows).toHaveLength(10);
  for (const choice of ["go", "nogo"]) {
    expect(new Set(rows.filter(p => p.correct_action === choice).map(p => p.cue_value)).size).toBe(5);
  }
});

it("distinguishes missed questions from withheld actions", () => {
  const rows = [{trial_kind:"query", choice_action:"", correct:null},
    {stage:"transfer", macro_block:"approach", choice_action:"go"},
    {stage:"transfer", macro_block:"approach", choice_action:"nogo"}] as unknown as ReducedTrialRow[];
  expect(summarizeTrials(rows)).toMatchObject({queryAccuracy:null, queryMissed:1, approachGoRate:0.5});
});
