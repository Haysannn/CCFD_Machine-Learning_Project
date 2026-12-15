import { FEATURE_COLUMNS } from "../lib/format.js";
import { getState, setActive } from "../shared/stores/presetStore.js";

export function usePreset(form, { onChange } = {}) {
  const fields = Object.fromEntries(FEATURE_COLUMNS.map((column) => [column, form.elements[column]]));

  function fill(values, actual, { id = null, source = "" } = {}) {
    for (const column of FEATURE_COLUMNS) fields[column].value = values[column];
    setActive(id);
    onChange?.(actual, source);
  }

  function apply(id) {
    const presets = getState().presets;
    const preset = id === "random" ? presets[Math.floor(Math.random() * presets.length)] : presets.find((item) => item.id === id);
    if (preset) fill(preset.values, preset.actual, { id: preset.featured ? preset.id : null, source: `Loaded sample row: ${preset.label}` });
  }

  function clear() {
    form.reset();
    setActive(null);
    onChange?.(undefined, "");
  }

  function read() {
    const values = {};
    for (const column of FEATURE_COLUMNS) {
      const value = Number(fields[column].value);
      if (fields[column].value.trim() === "" || !Number.isFinite(value)) {
        throw new Error(`${column} needs a number. Paste a row or pick a sample to fill every field.`);
      }
      values[column] = value;
    }
    return values;
  }

  form.addEventListener("input", (event) => {
    if (!(event.target.name in fields)) return;
    setActive(null);
    onChange?.(undefined, "edited");
  });

  return { apply, clear, fill, read };
}
