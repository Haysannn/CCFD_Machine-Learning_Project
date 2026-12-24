import { formatInteger, formatScore } from "../lib/format.js";
import { DEFAULT_THRESHOLD, MAX_THRESHOLD, MIN_THRESHOLD, TEST_TRADE_OFF } from "../lib/threshold.js";
import { setThreshold, subscribeThreshold } from "../shared/stores/thresholdStore.js";

export function ThresholdControl(container) {
  const id = `${container.id}-range`;
  const [{ frauds, legit }] = TEST_TRADE_OFF;
  const options = TEST_TRADE_OFF.map(
    (point) => `
      <button type="button" class="threshold-option" data-threshold="${point.threshold}">
        <strong>${point.threshold === DEFAULT_THRESHOLD ? "Default" : "Catch more fraud"} (${formatScore(point.threshold, 2)})</strong>
        <span><b class="text-good">${point.caught}</b> of ${point.frauds} frauds caught</span>
        <span><b class="text-warn">${point.falseAlarms}</b> false alarms</span>
      </button>`,
  ).join("");

  container.innerHTML = `
    <div class="threshold-layout">
      <div class="threshold-main">
        <div class="card-head">
          <h2><label for="${id}">Fraud threshold</label></h2>
          <output class="threshold-value" for="${id}"></output>
        </div>
        <input id="${id}" type="range" min="${MIN_THRESHOLD}" max="${MAX_THRESHOLD}" step="0.01">
        <p class="hint">Lower it to catch more fraud, at the cost of more false alarms.</p>
      </div>
      <div class="threshold-options">${options}</div>
    </div>
    <p class="hint">Button counts are from the held-out test set: ${frauds} frauds and ${formatInteger(legit)} normal payments.</p>`;

  const range = container.querySelector("input");
  const output = container.querySelector("output");
  const buttons = container.querySelectorAll("[data-threshold]");
  range.addEventListener("input", () => setThreshold(Number(range.value)));
  for (const button of buttons) {
    button.addEventListener("click", () => setThreshold(Number(button.dataset.threshold)));
  }

  return subscribeThreshold((threshold) => {
    range.value = threshold;
    output.textContent = formatScore(threshold, 2);
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.threshold) === threshold));
    }
  });
}
