import assert from "node:assert/strict";
import test from "node:test";

import {
  CATCH_MORE_THRESHOLD,
  DEFAULT_THRESHOLD,
  MAX_THRESHOLD,
  MIN_THRESHOLD,
  TEST_TRADE_OFF,
  applyThreshold,
  clampThreshold,
  classify,
  summarize,
} from "../lib/threshold.js";

const SAMPLE_ROWS = [
  ...[0.478207, 0.000668, 0.002745, 0.98863, 0.177835].map((fraud_probability) => ({ Class: 1, fraud_probability })),
  ...[0.000255, 0.003026, 0.00052].map((fraud_probability) => ({ Class: 0, fraud_probability })),
];

test("threshold stays in range with two decimals", () => {
  assert.equal(clampThreshold(0), MIN_THRESHOLD);
  assert.equal(clampThreshold(1), MAX_THRESHOLD);
  assert.equal(clampThreshold("0.126"), 0.13);
  for (const value of ["", "abc", null, undefined, NaN, Infinity]) {
    assert.equal(clampThreshold(value), DEFAULT_THRESHOLD);
  }
});

test("a score equal to the threshold is flagged", () => {
  assert.equal(classify(0.5, 0.5), 1);
  assert.equal(classify(0.4999, 0.5), 0);
});

test("applying a threshold leaves the input rows alone", () => {
  const rows = [{ fraud_probability: 0.2, prediction: 0, Amount: 5 }];
  assert.deepEqual(applyThreshold(rows, 0.1), [{ fraud_probability: 0.2, prediction: 1, Amount: 5 }]);
  assert.equal(rows[0].prediction, 0);
});

test("a lower threshold catches more of the sample frauds", () => {
  assert.deepEqual(summarize(applyThreshold(SAMPLE_ROWS, DEFAULT_THRESHOLD)), {
    total: 8, flagged: 1, hasLabels: true, frauds: 5, caught: 1, falseAlarms: 0, wrong: 4,
  });
  assert.equal(summarize(applyThreshold(SAMPLE_ROWS, CATCH_MORE_THRESHOLD)).caught, 3);
});

test("false alarms count as wrong and unlabelled rows do not", () => {
  const rows = [{ Class: 0, prediction: 1 }, { Class: null, prediction: 1 }, { prediction: 0 }];
  assert.deepEqual(summarize(rows), {
    total: 3, flagged: 2, hasLabels: true, frauds: 0, caught: 0, falseAlarms: 1, wrong: 1,
  });
  assert.equal(summarize([{ prediction: 1 }]).hasLabels, false);
  assert.equal(summarize([]).total, 0);
});

test("trade-off figures cover both presets on the same test set", () => {
  assert.deepEqual(TEST_TRADE_OFF.map((point) => point.threshold), [DEFAULT_THRESHOLD, CATCH_MORE_THRESHOLD]);
  for (const { frauds, legit } of TEST_TRADE_OFF) assert.equal(frauds + legit, 56746);
});
