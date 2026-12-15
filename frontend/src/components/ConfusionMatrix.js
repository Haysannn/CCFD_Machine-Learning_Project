import { escapeHtml, formatInteger, formatPercent } from "../lib/format.js";

function cell(value, rowTotal, tone, title, note) {
  return `
    <div class="cm-cell cm-${tone}" title="${title}: ${formatInteger(value)} of ${formatInteger(rowTotal)} (${formatPercent(value / rowTotal, 2)})">
      <span class="cm-value">${formatInteger(value)}</span>
      <span class="cm-note">${note}</span>
    </div>`;
}

export function ConfusionMatrix(model) {
  const { tn, fp, fn, tp, legit, fraud } = model.matrix;
  return `
    <article class="card cm-card ${model.selected ? "is-selected" : ""}">
      <header class="cm-head">
        <h3>${escapeHtml(model.label)}</h3>
        <span class="run">Run ${model.run}${model.selected ? ` · <span class="deployed">deployed</span>` : ""}</span>
      </header>
      <div class="cm-grid">
        <span></span>
        <span class="cm-axis">Pred. legit</span>
        <span class="cm-axis">Pred. fraud</span>
        <span class="cm-axis cm-axis-row">Actual legit</span>
        ${cell(tn, legit, "neutral", "Correctly cleared", "correct")}
        ${cell(fp, legit, "warn", "False alarms", "false alarm")}
        <span class="cm-axis cm-axis-row">Actual fraud</span>
        ${cell(fn, fraud, "bad", "Missed fraud", "missed")}
        ${cell(tp, fraud, "good", "Caught fraud", "caught")}
      </div>
      <p class="cm-foot">Caught ${tp} of ${fraud} frauds, ${formatInteger(fp)} false alarms</p>
    </article>`;
}
