import { ConfusionMatrix } from "./components/ConfusionMatrix.js";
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
  parseRow,
  toCsv,
} from "./lib/format.js";
import { METRICS, loadResults } from "./service/resultsService.js";
import { getHealth, getSample, predictCsv } from "./shared/api/client.js";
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
    status.textContent = `API online · ${health.model}`;
  } catch {
    status.dataset.state = "down";
    status.textContent = "API offline";
  }
}

function setupChecker() {
  const form = $("#checker-form");
  const paste = $("#paste-row");
  const status = $("#fill-status");
  $("#pca-fields").innerHTML = FEATURE_COLUMNS.filter((column) => column.startsWith("V"))
    .map((column) => `<label>${column}<input name="${column}" type="number" step="any" required></label>`)
    .join("");

  const countPca = () => {
    const filled = [...form.querySelectorAll("#pca-fields input")].filter((input) => input.value.trim() !== "").length;
    $("#pca-count").textContent = `${filled} of 28 filled`;
  };

  let actual;
  const preset = usePreset(form, {
    onChange: (label, source) => {
      actual = label;
      countPca();
      showError($("#checker-error"), null);
      if (source === "edited") {
        if (status.dataset.source) status.textContent = `${status.dataset.source}, edited`;
        return;
      }
      status.dataset.source = source;
      status.dataset.state = "";
      status.textContent = source;
    },
  });
  PresetPicker($("#preset-picker"), {
    onPick: (id) => {
      paste.value = "";
      preset.apply(id);
    },
  });

  paste.addEventListener("input", () => {
    if (!paste.value.trim()) {
      status.textContent = "";
      return;
    }
    try {
      const row = parseRow(paste.value);
      preset.fill(row.values, row.actual, { source: "Loaded the pasted row" });
    } catch (error) {
      status.dataset.source = "";
      status.dataset.state = "error";
      status.textContent = error.message;
    }
  });

  $("#clear-btn").addEventListener("click", () => {
    preset.clear();
    paste.value = "";
    status.textContent = "";
    status.dataset.source = "";
    renderVerdict(null);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showError($("#checker-error"), null);
    try {
      const values = preset.read();
      const result = await withBusy($("#score-btn"), "Scoring…", () =>
        predictCsv(new Blob([toCsv([values], FEATURE_COLUMNS)]), "transaction.csv"),
      );
      renderVerdict({ ...result.predictions[0], Class: actual });
    } catch (error) {
      showError($("#checker-error"), error);
    }
  });
}

function renderVerdict(row) {
  const verdict = $("#verdict");
  $("#verdict-detail").hidden = !row;
  if (!row) {
    verdict.dataset.state = "idle";
    verdict.innerHTML = `<strong>Nothing scored yet</strong><span>Load a row and press Score.</span>`;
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
  $("#fact-actual").innerHTML = row.Class === undefined ? `<span class="muted">Unknown</span>` : badge(row.Class);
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
      statTile(formatScore(Math.max(...rows.map((row) => row.fraud_probability)), 3), "Highest probability"),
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
    run(event.currentTarget, "Running…", getSample, "Saved sample"),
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

  $("#template-btn").addEventListener("click", () =>
    download("transactions_template.csv", `${FEATURE_COLUMNS.join(",")}\n`),
  );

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
    const sample = await getSample();
    setPresets(presetsFromRows(sample.predictions));
  } catch (error) {
    setStatus("error", error.message);
  }
}

function metricCell(value, best) {
  return `
    <td class="metric ${value === best ? "is-best" : ""}">
      <div class="bar"><div class="bar-fill" style="width:${value * 100}%"></div></div>
      <span>${formatScore(value)}</span>
    </td>`;
}

async function renderResults() {
  resultsLoaded = true;
  showError($("#results-error"), null);
  try {
    const data = await loadResults();
    const selected = data.models.find((model) => model.selected) ?? data.models[0];

    $("#results-stats").innerHTML = [
      statTile(formatInteger(data.dataset.transactions), "Rows after cleaning", `${formatInteger(data.dataset.duplicates_removed)} duplicates removed`),
      statTile(formatInteger(data.testRows), "Test rows", `${data.testFraud} fraud · ${formatPercent(data.testFraud / data.testRows, 2)}`),
      statTile(escapeHtml(selected.label), "Deployed model", `F1 ${formatScore(selected.f1)}`),
      statTile(`${selected.matrix.tp} / ${selected.matrix.fraud}`, "Test frauds caught", `${selected.matrix.fp} false alarms`),
    ].join("");

    $("#results-table").innerHTML = `
      <div class="table-wrap">
        <table class="compare">
          <thead>
            <tr>
              <th>Run</th><th>Model</th><th>Class weight</th>
              ${METRICS.map((metric) => `<th>${metric.label}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${data.models
              .map(
                (model) => `
                <tr class="${model.selected ? "is-selected" : ""}">
                  <td class="num">${model.run}</td>
                  <td>${escapeHtml(model.name)}${model.selected ? ` <span class="deployed">deployed</span>` : ""}</td>
                  <td>${escapeHtml(model.class_weight ?? "none")}</td>
                  ${METRICS.map((metric) => metricCell(model[metric.key], data.best[metric.key])).join("")}
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>`;

    $("#results-matrices").innerHTML = data.models.map(ConfusionMatrix).join("");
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
