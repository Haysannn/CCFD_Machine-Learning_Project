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

export function presetsFromRows(featuredRows, otherRows = []) {
  return [...featuredRows, ...otherRows].map((row, index) => ({
    id: `preset-${index}`,
    label: `${row.Class === 1 ? "Fraud" : "Legit"} ${formatAmount(row.Amount)}`,
    amount: formatAmount(row.Amount),
    actual: row.Class,
    featured: index < featuredRows.length,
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
