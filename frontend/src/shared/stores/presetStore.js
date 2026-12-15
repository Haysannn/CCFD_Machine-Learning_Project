import { FEATURE_COLUMNS, formatAmount } from "../../lib/format.js";

const state = { presets: [], activeId: null, status: "idle", error: "" };
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener(state);
}

export function subscribe(listener) {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export function getState() {
  return state;
}

export function setStatus(status, error = "") {
  Object.assign(state, { status, error });
  emit();
}

export function presetsFromRows(rows, perClass = 3) {
  const pick = (label) => rows.filter((row) => row.Class === label).slice(0, perClass);
  return [...pick(0), ...pick(1)].map((row, index) => ({
    id: `preset-${index}`,
    label: `${row.Class === 1 ? "Fraud" : "Legitimate"} · ${formatAmount(row.Amount)}`,
    actual: row.Class,
    values: Object.fromEntries(FEATURE_COLUMNS.map((column) => [column, row[column]])),
  }));
}

export function setPresets(presets) {
  Object.assign(state, { presets, status: "ready", error: "" });
  emit();
}

export function setActive(id) {
  state.activeId = id;
  emit();
}
