export const DEFAULT_THRESHOLD = 0.5;
export const CATCH_MORE_THRESHOLD = 0.04;
export const MIN_THRESHOLD = 0.01;
export const MAX_THRESHOLD = 0.99;

export const TEST_TRADE_OFF = [
  { threshold: DEFAULT_THRESHOLD, caught: 55, frauds: 95, falseAlarms: 10, legit: 56651 },
  { threshold: CATCH_MORE_THRESHOLD, caught: 74, frauds: 95, falseAlarms: 20, legit: 56651 },
];

export function clampThreshold(value) {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return DEFAULT_THRESHOLD;
  return Math.round(Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, number)) * 100) / 100;
}

export function classify(probability, threshold) {
  return probability >= threshold ? 1 : 0;
}

export function applyThreshold(rows, threshold) {
  return rows.map((row) => ({ ...row, prediction: classify(row.fraud_probability, threshold) }));
}

export function summarize(rows) {
  const count = (matches) => rows.filter(matches).length;
  const frauds = count((row) => row.Class === 1);
  const caught = count((row) => row.Class === 1 && row.prediction === 1);
  const falseAlarms = count((row) => row.Class === 0 && row.prediction === 1);
  return {
    total: rows.length,
    flagged: count((row) => row.prediction === 1),
    hasLabels: rows.some((row) => row.Class === 0 || row.Class === 1),
    frauds,
    caught,
    falseAlarms,
    wrong: frauds - caught + falseAlarms,
  };
}
