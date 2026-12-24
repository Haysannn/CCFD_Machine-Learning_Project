import { formatAmount, formatDuration, formatScore } from "../lib/format.js";

export function badge(value) {
  if (value === 1) return `<span class="badge badge-fraud">Fraud</span>`;
  if (value === 0) return `<span class="badge badge-legit">Legitimate</span>`;
  return `<span class="muted">–</span>`;
}

export function probabilityBar(probability, threshold) {
  const width = Math.max(0, Math.min(1, probability)) * 100;
  const tone = probability >= threshold ? "fraud" : "legit";
  return `
    <div class="prob" title="Fraud probability ${formatScore(probability)}">
      <div class="prob-track"><div class="prob-fill prob-${tone}" style="width:${width}%"></div><div class="prob-threshold" style="left:${threshold * 100}%"></div></div>
      <span class="prob-value">${formatScore(probability, 3)}</span>
    </div>`;
}

export function PredictionTable(rows, threshold) {
  const hasLabels = rows.some((row) => row.Class === 0 || row.Class === 1);
  if (!rows.length) return `<p class="empty">No rows match this filter.</p>`;

  const body = rows
    .map((row) => {
      const outcome = row.Class !== 0 && row.Class !== 1 ? `<span class="muted">–</span>`
        : row.Class === row.prediction ? `<span class="muted">Correct</span>`
        : row.Class === 1 ? `<span class="text-bad">Missed fraud</span>` : `<span class="text-warn">False alarm</span>`;
      const matchCell = hasLabels ? `<td>${outcome}</td>` : "";
      return `
        <tr class="${row.prediction === 1 ? "row-flagged" : ""}">
          <td class="num muted">${row.index + 1}</td>
          <td class="num">${formatDuration(row.Time)}</td>
          <td class="num">${formatAmount(row.Amount)}</td>
          <td>${probabilityBar(row.fraud_probability, threshold)}</td>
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
            ${hasLabels ? "<th>True label</th><th>Result</th>" : ""}
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}
