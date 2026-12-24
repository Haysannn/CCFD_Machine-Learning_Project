import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { curvePoints, nearestPoint } from "../components/PrecisionRecallChart.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const curve = curvePoints(read("../data/pr_curve.json"));
const { operating_points: published } = read("../../../backend/data/results/model_results.json").threshold_analysis;

test("every published threshold sits on the curve", () => {
  for (const point of published) {
    const match = curve.find((item) => item.fraud_caught === point.fraud_caught && item.false_alarms === point.false_alarms);
    assert.ok(match, `threshold ${point.threshold} is off the curve`);
    assert.ok(Math.abs(match.precision - point.precision) < 1e-9);
    assert.ok(Math.abs(match.recall - point.recall) < 1e-9);
  }
});

test("the curve has no large recall gaps", () => {
  assert.equal(curve.at(-1).recall, 1);
  for (let i = 1; i < curve.length; i += 1) {
    assert.ok(curve[i].recall >= curve[i - 1].recall);
    assert.ok(curve[i].recall - curve[i - 1].recall < 0.05);
  }
});

test("the nearest point is found", () => {
  assert.equal(nearestPoint([1, 5, 9], (value) => Math.abs(value - 6)).point, 5);
});
