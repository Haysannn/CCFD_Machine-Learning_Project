import { PredictionTable, badge } from "./components/PredictionTable.js";
import { PresetPicker } from "./components/PresetPicker.js";
import { usePreset } from "./hooks/usePreset.js";
import {
  FEATURE_COLUMNS,
  escapeHtml,
  formatAmount,
  formatInteger,
  formatPercent,
  formatScore,
  toCsv,
} from "./lib/format.js";
import { METRICS, loadResults } from "./service/resultsService.js";
import { getHealth, getSample, getSampleRows, predictCsv } from "./shared/api/client.js";
import { presetsFromRows, setPresets, setStatus } from "./shared/stores/presetStore.js";

const $ = (selector) => document.querySelector(selector);

function showError(element, error) {
  element.textContent = error ? error.message ?? String(error) : "";
  element.hidden = !error;
}

async function withBusy(element, label, task) {
  const original = element.textContent;
  element.disabled = true;
  element.textContent = label;
  try {
    return await task();
  } finally {
    element.disabled = false;
    element.textContent = original;
  }
}

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

function statTile(value, label, note = "") {
  return `
    <div class="stat">
      <strong>${value}</strong>
      <span>${label}</span>
      ${note ? `<small>${note}</small>` : ""}
    </div>`;
}

const VIEWS = ["checker", "batch", "results"];
let resultsLoaded = false;

function route() {
  const name = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "checker";
  for (const view of VIEWS) $(`#view-${view}`).hidden = view !== name;
  for (const link of document.querySelectorAll(".nav a")) {
    if (link.dataset.view === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const section = $(`#view-${name}`);
  $("#view-title").textContent = section.dataset.title;
  $("#view-subtitle").textContent = section.dataset.subtitle;
  document.title = `${section.dataset.title} · Credit Card Fraud Detection`;
  if (name === "results" && !resultsLoaded) renderResults();
}

async function checkHealth() {
  const status = $("#api-status");
  try {
    const health = await getHealth();
    status.dataset.state = "ok";
    status.textContent = "Online";
    status.title = health.model;
  } catch {
    status.dataset.state = "down";
    status.textContent = "Offline";
  }
}

function setupChecker() {
  const form = $("#checker-form");
  const status = $("#fill-status");
  const amount = $("#amount-input");
  const reset = $("#reset-btn");
  const range = $("#amount-range");
  $("#hidden-fields").insertAdjacentHTML(
    "beforeend",
    FEATURE_COLUMNS.filter((column) => column.startsWith("V"))
      .map((column) => `<input name="${column}" type="number" step="any">`)
      .join(""),
  );

  // Slider runs on a cube scale so small, everyday amounts get most of its length.
  const MAX_AMOUNT = 10000;
  const toPosition = (value) => Math.round(Math.cbrt(Math.min(value, MAX_AMOUNT) / MAX_AMOUNT) * 1000);
  const toAmount = (position) => {
    const value = MAX_AMOUNT * (position / 1000) ** 3;
    return value < 10 ? Math.round(value * 100) / 100 : Math.round(value);
  };

  let actual;
  let edited = false;
  let request = 0;
  let timer;

  async function score() {
    showError($("#checker-error"), null);
    const id = ++request;
    try {
      const values = preset.read();
      const result = await predictCsv(new Blob([toCsv([values], FEATURE_COLUMNS)]), "transaction.csv");
      if (id === request) renderVerdict({ ...result.predictions[0], Class: actual }, edited);
    } catch (error) {
      if (id === request) showError($("#checker-error"), error);
    }
  }

  const scoreSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(score, 150);
  };

  const preset = usePreset(form, {
    onChange: (label, source) => {
      showError($("#checker-error"), null);
      if (source === "edited") {
        edited = true;
        return;
      }
      actual = label;
      edited = false;
      amount.disabled = range.disabled = reset.disabled = !source;
      range.value = toPosition(Number(amount.value) || 0);
      status.dataset.source = source;
      status.dataset.state = "";
      status.textContent = source;
      if (source) scoreSoon();
    },
  });
  PresetPicker($("#preset-picker"), { onPick: (id) => preset.apply(id) });

  reset.addEventListener("click", () => {
    clearTimeout(timer);
    request++;
    preset.clear();
    showError($("#checker-error"), null);
    renderVerdict(null);
  });

  range.addEventListener("input", () => {
    amount.value = toAmount(Number(range.value));
    amount.dispatchEvent(new Event("input", { bubbles: true }));
  });

  amount.addEventListener("input", (event) => {
    if (event.isTrusted) range.value = toPosition(Number(amount.value) || 0);
    if (amount.value.trim() !== "") scoreSoon();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearTimeout(timer);
    score();
  });
}

function renderVerdict(row, edited = false) {
  const verdict = $("#verdict");
  $("#verdict-detail").hidden = !row;
  if (!row) {
    verdict.dataset.state = "idle";
    verdict.innerHTML = `<strong>Nothing scored yet</strong><span>Pick a sample to see the score.</span>`;
    return;
  }

  const fraud = row.prediction === 1;
  verdict.dataset.state = fraud ? "fraud" : "legit";
  verdict.innerHTML = `
    <strong>${fraud ? "Likely fraud" : "Looks legitimate"}</strong>
    <span>${formatPercent(row.fraud_probability, 2)} chance of fraud</span>`;

  const fill = $("#meter-fill");
  fill.style.width = `${Math.max(1, row.fraud_probability * 100)}%`;
  fill.dataset.tone = fraud ? "fraud" : "legit";
  $("#fact-prob").textContent = formatScore(row.fraud_probability, 6);
  $("#fact-pred").innerHTML = badge(row.prediction);
  $("#fact-actual").innerHTML = row.Class === undefined
    ? `<span class="muted">Unknown</span>`
    : `${badge(row.Class)}${edited ? ` <span class="hint">at original amount</span>` : ""}`;
  $("#fact-amount").textContent = formatAmount(row.Amount);
}

function setupBatch() {
  let rows = [];
  let source = "";
  let filter = "all";

  function render() {
    const hasLabels = rows.some((row) => row.Class === 0 || row.Class === 1);
    const flagged = rows.filter((row) => row.prediction === 1);
    const wrong = rows.filter((row) => hasLabels && row.Class !== row.prediction);
    const caught = rows.filter((row) => row.Class === 1 && row.prediction === 1).length;
    const frauds = rows.filter((row) => row.Class === 1).length;

    $("#batch-stats").innerHTML = [
      statTile(formatInteger(rows.length), "Rows scored", escapeHtml(source)),
      statTile(formatInteger(flagged.length), "Flagged as fraud", `${formatPercent(flagged.length / rows.length)} of rows`),
      hasLabels
        ? statTile(`${caught} / ${frauds}`, "Frauds caught", `${wrong.length} wrong prediction${wrong.length === 1 ? "" : "s"}`)
        : statTile("–", "Frauds caught", "Add a Class column to check"),
    ].join("");

    $("#filter-wrong").hidden = !hasLabels;
    if (!hasLabels && filter === "wrong") filter = "all";
    for (const button of document.querySelectorAll("[data-filter]")) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
    }

    const visible = { all: rows, flagged, wrong }[filter];
    $("#batch-title").textContent = `Predictions · ${visible.length} row${visible.length === 1 ? "" : "s"}`;
    $("#batch-table").innerHTML = PredictionTable(visible);
    $("#batch-output").hidden = false;
  }

  async function run(button, label, task, name) {
    showError($("#batch-error"), null);
    try {
      const result = await withBusy(button, label, task);
      rows = result.predictions.map((row, index) => ({ ...row, index }));
      source = name;
      filter = "all";
      render();
    } catch (error) {
      showError($("#batch-error"), error);
    }
  }

  $("#sample-btn").addEventListener("click", (event) =>
    run(event.currentTarget, "Scoring…", getSample, "20 saved rows"),
  );

  const dropzone = $("#dropzone");
  const upload = (file) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      showError($("#batch-error"), new Error("Choose a .csv file"));
      return;
    }
    run(dropzone.querySelector("strong"), `Scoring ${file.name}…`, () => predictCsv(file), file.name);
  };
  $("#file-input").addEventListener("change", (event) => {
    upload(event.target.files[0]);
    event.target.value = "";
  });
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("is-over");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-over"));
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-over");
    upload(event.dataTransfer.files[0]);
  });

  $("#export-btn").addEventListener("click", () => {
    const columns = Object.keys(rows[0]).filter((column) => column !== "index");
    download("fraud_predictions.csv", toCsv(rows, columns));
  });

  for (const button of document.querySelectorAll("[data-filter]")) {
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      render();
    });
  }
}

async function loadPresets() {
  setStatus("loading");
  try {
    const [featured, sample] = await Promise.all([getSampleRows(), getSample()]);
    setPresets(presetsFromRows(featured, sample.predictions));
  } catch (error) {
    setStatus("error", error.message);
  }
}

function metricItem(label, value, best, text = formatScore(value, 3)) {
  return `<div class="${value === best ? "is-best" : ""}"><dt>${label}</dt><dd>${text}</dd></div>`;
}

function confusionMatrix({ tn, fp, fn, tp }) {
  return `
    <table class="confusion-matrix">
      <caption>Confusion matrix · actual rows, predicted columns</caption>
      <thead><tr><th scope="col">Actual</th><th scope="col">Legitimate</th><th scope="col">Fraud</th></tr></thead>
      <tbody>
        <tr><th scope="row">Legitimate</th><td>${formatInteger(tn)}</td><td>${formatInteger(fp)}</td></tr>
        <tr><th scope="row">Fraud</th><td>${formatInteger(fn)}</td><td>${formatInteger(tp)}</td></tr>
      </tbody>
    </table>`;
}

function precisionRecallChart(curve, operatingPoints) {
  const x = (recall) => 44 + recall * 440;
  const y = (precision) => 238 - precision * 220;
  const line = curve.map((point) => `${x(point.recall)},${y(point.precision)}`).join(" ");
  const markers = operatingPoints
    .map(
      (point) => `
        <circle class="pr-marker" cx="${x(point.recall)}" cy="${y(point.precision)}" r="4">
          <title>Threshold ${formatScore(point.threshold, 2)}: precision ${formatPercent(point.precision)}, recall ${formatPercent(point.recall)}</title>
        </circle>`,
    )
    .join("");
  return `
    <svg viewBox="0 0 520 286" role="img" aria-label="Validation precision-recall curve for unweighted Logistic Regression">
      <line class="pr-axis" x1="44" y1="238" x2="494" y2="238"></line>
      <line class="pr-axis" x1="44" y1="18" x2="44" y2="238"></line>
      <line class="pr-grid" x1="44" y1="128" x2="494" y2="128"></line>
      <line class="pr-grid" x1="269" y1="18" x2="269" y2="238"></line>
      <polyline class="pr-line" points="${line}"></polyline>
      ${markers}
      <text x="44" y="258">0</text><text x="260" y="258">Recall</text><text x="484" y="258">1</text>
      <text x="17" y="238">0</text><text x="12" y="132">0.5</text><text x="17" y="24">1</text>
      <text class="pr-y-label" x="10" y="14">Precision</text>
    </svg>`;
}

async function renderResults() {
  resultsLoaded = true;
  showError($("#results-error"), null);
  try {
    const data = await loadResults();
    const selected = data.models.find((model) => model.selected) ?? data.models[0];

    const { tp, fp, fraud, legit } = selected.matrix;
    $("#results-stats").innerHTML = [
      statTile(`${tp} of ${fraud}`, "Frauds caught", `${formatPercent(tp / fraud)} of all fraud`),
      statTile(formatInteger(fp), "False alarms", `out of ${formatInteger(legit)} normal payments`),
      statTile(formatPercent(tp / (tp + fp)), "Alerts that are real fraud", `${tp} of ${tp + fp} alerts`),
      statTile(formatInteger(data.testRows), "Payments tested", `${fraud} of them fraud`),
    ].join("");

    const caughtBest = Math.max(...data.models.map((model) => model.matrix.tp));
    const alarmsBest = Math.min(...data.models.map((model) => model.matrix.fp));
    $("#results-table").innerHTML = data.models
      .map(
        (model) => `
        <article class="model-card ${model.selected ? "is-selected" : ""}">
          <header>
            <h3>${escapeHtml(model.name)}</h3>
            ${model.selected ? `<span class="deployed">In use</span>` : ""}
          </header>
          <p class="model-weight">Class weight: ${escapeHtml(model.class_weight ?? "none")}</p>
          <dl class="model-metrics">
            ${METRICS.map((metric) => metricItem(metric.label, model[metric.key], data.best[metric.key])).join("")}
            ${metricItem("Caught", model.matrix.tp, caughtBest, `${model.matrix.tp}<small> / ${model.matrix.fraud}</small>`)}
            ${metricItem("False alarms", model.matrix.fp, alarmsBest, formatInteger(model.matrix.fp))}
          </dl>
          ${confusionMatrix(model.matrix)}
        </article>`,
      )
      .join("");

    $("#threshold-table").innerHTML = `
      <div class="table-wrap threshold-table-wrap">
        <table>
          <thead><tr><th>Threshold</th><th>Precision</th><th>Recall</th><th>F1</th><th>Fraud caught</th><th>False alarms</th></tr></thead>
          <tbody>${data.threshold_analysis.operating_points
            .map((point) => `
              <tr${point.threshold === 0.5 ? ' class="threshold-default"' : ""}>
                <td>${formatScore(point.threshold, 2)}</td>
                <td>${formatPercent(point.precision)}</td>
                <td>${formatPercent(point.recall)}</td>
                <td>${formatScore(point.f1, 3)}</td>
                <td>${point.fraud_caught} / ${point.fraud_total}</td>
                <td>${formatInteger(point.false_alarms)}</td>
              </tr>`)
            .join("")}</tbody>
        </table>
      </div>`;
    $("#threshold-curve").innerHTML = precisionRecallChart(
      data.threshold_analysis.precision_recall_curve,
      data.threshold_analysis.operating_points,
    );
  } catch (error) {
    resultsLoaded = false;
    showError($("#results-error"), error);
  }
}

setupChecker();
setupBatch();
window.addEventListener("hashchange", route);
route();
checkHealth();
loadPresets();
