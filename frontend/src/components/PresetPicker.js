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
    const chips = presets
      .filter((preset) => preset.featured)
      .sort((a, b) => a.actual - b.actual)
      .map(
        (preset) => `
          <button type="button" class="chip ${preset.actual === 1 ? "chip-fraud" : "chip-legit"}"
            data-id="${preset.id}" aria-pressed="${preset.id === activeId}">${escapeHtml(preset.label)}</button>`,
      );
    chips.push(`<button type="button" class="chip chip-random" data-id="random">Random row</button>`);
    container.innerHTML = chips.join("");
  });
}
