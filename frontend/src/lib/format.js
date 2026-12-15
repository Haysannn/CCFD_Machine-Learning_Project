export const FEATURE_COLUMNS = ["Time", ...Array.from({ length: 28 }, (_, i) => `V${i + 1}`), "Amount"];

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" });

export function formatInteger(value) {
  return Number.isFinite(value) ? integer.format(value) : "–";
}

export function formatAmount(value) {
  return Number.isFinite(value) ? currency.format(value) : "–";
}

export function formatPercent(value, digits = 1) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(digits)}%` : "–";
}

export function formatScore(value, digits = 4) {
  return Number.isFinite(value) ? value.toFixed(digits) : "–";
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "–";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function labelFor(value) {
  if (value === 1) return "Fraud";
  if (value === 0) return "Legitimate";
  return "–";
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, columns = Object.keys(rows[0] ?? {})) {
  const lines = [columns.map(csvCell).join(",")];
  for (const row of rows) lines.push(columns.map((column) => csvCell(row[column])).join(","));
  return `${lines.join("\n")}\n`;
}

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function splitLine(line) {
  return line.split(/[,\t;]/).map((cell) => cell.trim().replace(/^"|"$/g, ""));
}

export function parseRow(text) {
  const lines = text.trim().split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) throw new Error("Paste a row first");

  let header = null;
  let cells = splitLine(lines.at(-1));
  if (lines.length > 1 && splitLine(lines[0]).includes("Amount")) header = splitLine(lines[0]);

  const named = header
    ? Object.fromEntries(header.map((column, index) => [column, cells[index]]))
    : cells.length === 30 || cells.length === 31
      ? Object.fromEntries([...FEATURE_COLUMNS, "Class"].map((column, index) => [column, cells[index]]))
      : null;
  if (!named) throw new Error(`Expected 30 values (Time, V1–V28, Amount) or 31 with Class, got ${cells.length}`);

  const values = {};
  for (const column of FEATURE_COLUMNS) {
    const value = Number(named[column]);
    if (named[column] === undefined || named[column] === "" || !Number.isFinite(value)) {
      throw new Error(`${column} is missing or not a number`);
    }
    values[column] = value;
  }
  const label = Number(named.Class);
  return { values, actual: label === 0 || label === 1 ? label : undefined };
}
