import { escapeHtml } from "../lib/format.js";
import { subscribe } from "../shared/stores/presetStore.js";

export function PresetPicker(container, { onPick }) {
  container.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-id]");
    if (button) onPick(button.dataset.id);
  });

  return subscribe(({ presets, activeId, status, error }) => {
    if (status === "loading") {
      container.innerHTML = `<p class="hint">Loading sample transactions…</p>`;
      return;
    }
    if (status === "error") {
      container.innerHTML = `<p class="hint">Presets unavailable: ${escapeHtml(error)}</p>`;
      return;
    }
    container.innerHTML = presets
      .map(
        (preset) => `
          <button type="button" class="chip ${preset.actual === 1 ? "chip-fraud" : "chip-legit"}"
            data-id="${preset.id}" aria-pressed="${preset.id === activeId}">
            <span class="chip-icon" aria-hidden="true">${preset.actual === 1 ? "!" : "✓"}</span>${escapeHtml(preset.label)}
          </button>`,
      )
      .join("");
  });
}
