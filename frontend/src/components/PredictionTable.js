import { escapeHtml, formatAmount, formatDuration, formatScore, labelFor } from "../lib/format.js";

export function badge(value) {
  if (value === 1) return `<span class="badge badge-fraud"><span aria-hidden="true">!</span>Fraud</span>`;
  if (value === 0) return `<span class="badge badge-legit"><span aria-hidden="true">✓</span>Legitimate</span>`;
  return `<span class="muted">–</span>`;
}

export function probabilityBar(probability) {
  const width = Math.max(0, Math.min(1, probability)) * 100;
  const tone = probability >= 0.5 ? "fraud" : "legit";
  return `
    <div class="prob" title="Fraud probability ${formatScore(probability)}">
      <div class="prob-track"><div class="prob-fill prob-${tone}" style="width:${width}%"></div><div class="prob-threshold"></div></div>
      <span class="prob-value">${formatScore(probability, 3)}</span>
    </div>`;
}

export function PredictionTable(rows) {
  const hasLabels = rows.some((row) => row.Class === 0 || row.Class === 1);
  if (!rows.length) return `<p class="empty">No rows match this filter.</p>`;

  const body = rows
    .map((row) => {
      const match = hasLabels && row.Class === row.prediction;
      const matchCell = hasLabels
        ? `<td>${match ? `<span class="muted">✓ Match</span>` : `<span class="text-warn">✕ ${escapeHtml(labelFor(row.Class))} missed</span>`}</td>`
        : "";
      return `
        <tr class="${row.prediction === 1 ? "row-flagged" : ""}">
          <td class="num muted">${row.index + 1}</td>
          <td class="num">${formatDuration(row.Time)}</td>
          <td class="num">${formatAmount(row.Amount)}</td>
          <td>${probabilityBar(row.fraud_probability)}</td>
          <td>${badge(row.prediction)}</td>
          ${hasLabels ? `<td>${badge(row.Class)}</td>${matchCell}` : ""}
        </tr>`;
    })
    .join("");

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="num">#</th>
            <th class="num" title="Time since the first transaction in the dataset">Time</th>
            <th class="num">Amount</th>
            <th>Fraud probability</th>
            <th>Prediction</th>
            ${hasLabels ? "<th>Actual</th><th>Check</th>" : ""}
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}
