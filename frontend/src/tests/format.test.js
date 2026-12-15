import assert from "node:assert/strict";
import test from "node:test";

import {
  FEATURE_COLUMNS,
  escapeHtml,
  formatAmount,
  formatDuration,
  formatInteger,
  formatPercent,
  formatScore,
  labelFor,
  toCsv,
} from "../lib/format.js";

test("feature columns match the model input", () => {
  assert.equal(FEATURE_COLUMNS.length, 30);
  assert.equal(FEATURE_COLUMNS[0], "Time");
  assert.equal(FEATURE_COLUMNS[28], "V28");
  assert.equal(FEATURE_COLUMNS.at(-1), "Amount");
});

test("numbers format for display", () => {
  assert.equal(formatInteger(283726), "283,726");
  assert.equal(formatAmount(1847.5), "€1,847.50");
  assert.equal(formatPercent(0.8462), "84.6%");
  assert.equal(formatPercent(0.0017, 2), "0.17%");
  assert.equal(formatScore(0.123456), "0.1235");
  assert.equal(formatDuration(3725), "1h 02m");
});

test("missing values show a dash", () => {
  assert.equal(formatInteger(undefined), "–");
  assert.equal(formatPercent(Number.NaN), "–");
  assert.equal(formatScore(null), "–");
});

test("labels follow the Class column", () => {
  assert.equal(labelFor(1), "Fraud");
  assert.equal(labelFor(0), "Legitimate");
  assert.equal(labelFor(undefined), "–");
});

test("rows become CSV with escaping", () => {
  const csv = toCsv([{ a: 1, b: "x,y" }, { a: 2, b: 'say "hi"' }]);
  assert.equal(csv, 'a,b\n1,"x,y"\n2,"say ""hi"""\n');
});

test("html is escaped", () => {
  assert.equal(escapeHtml('<b a="1">&\'</b>'), "&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;");
  assert.equal(escapeHtml(null), "");
});
