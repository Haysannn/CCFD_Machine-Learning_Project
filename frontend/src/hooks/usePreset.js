import { FEATURE_COLUMNS } from "../lib/format.js";
import { getState, setActive } from "../shared/stores/presetStore.js";

export function usePreset(form, { onApply } = {}) {
  const fields = Object.fromEntries(FEATURE_COLUMNS.map((column) => [column, form.elements[column]]));

  function apply(id) {
    const preset = getState().presets.find((item) => item.id === id);
    if (!preset) return;
    for (const column of FEATURE_COLUMNS) fields[column].value = preset.values[column];
    setActive(id);
    onApply?.(preset);
  }

  function clear() {
    form.reset();
    setActive(null);
  }

  function read() {
    const values = {};
    for (const column of FEATURE_COLUMNS) {
      const value = Number(fields[column].value);
      if (fields[column].value.trim() === "" || !Number.isFinite(value)) {
        fields[column].focus();
        throw new Error(`${column} needs a number`);
      }
      values[column] = value;
    }
    return values;
  }

  form.addEventListener("input", () => {
    if (getState().activeId) setActive(null);
  });

  return { apply, clear, read };
}
