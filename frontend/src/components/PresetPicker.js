import { escapeHtml } from "../lib/format.js";
import { subscribe } from "../shared/stores/presetStore.js";

export function PresetPicker(container, { onPick }) {
  container.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-id]");
    if (button) onPick(button.dataset.id);
  });

  return subscribe(({ presets, activeId, status, error }) => {
    if (status === "loading") {
      container.innerHTML = `<p class="hint">Loading sample rows…</p>`;
      return;
    }
    if (status === "error") {
      container.innerHTML = `<p class="hint">Sample rows unavailable: ${escapeHtml(error)}</p>`;
      return;
    }
    const group = (actual, name) => {
      const chips = presets
        .filter((preset) => preset.featured && preset.actual === actual)
        .map(
          (preset) => `
            <button type="button" class="chip ${actual === 1 ? "chip-fraud" : "chip-legit"}" data-id="${preset.id}"
              aria-label="${escapeHtml(preset.label)}" aria-pressed="${preset.id === activeId}">${escapeHtml(preset.amount)}</button>`,
        )
        .join("");
      return `<div class="chip-group"><span class="chip-label">${name}</span><div class="chips">${chips}</div></div>`;
    };
    container.innerHTML = `
      ${group(0, "Legit")}
      ${group(1, "Fraud")}
      <button type="button" class="chip chip-random" data-id="random">Random row</button>`;
  });
}
