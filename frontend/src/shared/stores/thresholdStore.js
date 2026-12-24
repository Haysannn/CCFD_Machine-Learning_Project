import { DEFAULT_THRESHOLD, clampThreshold } from "../../lib/threshold.js";

let threshold = DEFAULT_THRESHOLD;
const listeners = new Set();

export function getThreshold() {
  return threshold;
}

export function setThreshold(value) {
  const next = clampThreshold(value);
  if (next === threshold) return;
  threshold = next;
  for (const listener of listeners) listener(threshold);
}

export function subscribeThreshold(listener) {
  listeners.add(listener);
  listener(threshold);
  return () => listeners.delete(listener);
}
