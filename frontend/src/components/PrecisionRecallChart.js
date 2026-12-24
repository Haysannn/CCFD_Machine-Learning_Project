import { formatInteger, formatPercent, formatScore } from "../lib/format.js";
import { DEFAULT_THRESHOLD } from "../lib/threshold.js";

const HEIGHT = 340;
const PAD = { top: 18, right: 18, bottom: 46, left: 54 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

export function curvePoints({ fraud_total: total, points }) {
  return points.map((point) => ({
    ...point,
    fraud_total: total,
    recall: point.fraud_caught / total,
    precision: point.fraud_caught / (point.fraud_caught + point.false_alarms),
  }));
}

export function nearestPoint(points, distance) {
  return points.reduce(
    (best, point) => {
      const gap = distance(point);
      return gap < best.gap ? { point, gap } : best;
    },
    { point: null, gap: Infinity },
  );
}

const thresholdText = (value) => formatScore(value, value < 0.01 ? 5 : 2);

export function PrecisionRecallChart(container, { curve, operatingPoints, onSelect }) {
  const points = curvePoints(curve);
  let active = operatingPoints.find((point) => point.threshold === DEFAULT_THRESHOLD) ?? operatingPoints[0];
  let width = 0;

  container.innerHTML = `
    <div class="pr-plot" tabindex="0" role="group" aria-label="Precision-recall curve on validation data. Use the arrow keys to move between thresholds."></div>
    <div class="pr-readout" aria-live="polite"></div>`;
  const plot = container.querySelector(".pr-plot");
  const readout = container.querySelector(".pr-readout");

  const x = (recall) => PAD.left + recall * (width - PAD.left - PAD.right);
  const y = (precision) => HEIGHT - PAD.bottom - precision * (HEIGHT - PAD.top - PAD.bottom);

  function draw() {
    const line = points.map((point) => `${x(point.recall).toFixed(1)},${y(point.precision).toFixed(1)}`).join(" ");
    plot.innerHTML = `
      <svg width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" aria-hidden="true">
        ${TICKS.map((tick) => `
          <line class="pr-grid" x1="${x(0)}" x2="${x(1)}" y1="${y(tick)}" y2="${y(tick)}"></line>
          <text x="${PAD.left - 10}" y="${y(tick) + 4}" text-anchor="end">${tick * 100}%</text>
          <text x="${x(tick)}" y="${HEIGHT - PAD.bottom + 20}" text-anchor="middle">${tick * 100}%</text>`).join("")}
        <text class="pr-axis-title" x="${x(0.5)}" y="${HEIGHT - 6}" text-anchor="middle">Recall (fraud caught)</text>
        <text class="pr-axis-title" transform="translate(12 ${y(0.5)}) rotate(-90)" text-anchor="middle">Precision (correct alerts)</text>
        <polyline class="pr-line" points="${line}"></polyline>
        <line class="pr-guide" data-guide="x"></line>
        <line class="pr-guide" data-guide="y"></line>
        ${operatingPoints.map((point) => `<circle class="pr-marker" cx="${x(point.recall)}" cy="${y(point.precision)}" r="5"></circle>`).join("")}
        <circle class="pr-active" r="8"></circle>
        <text class="pr-active-label" text-anchor="end"></text>
      </svg>`;
    show(active);
  }

  function show(point) {
    active = point;
    const [px, py] = [x(point.recall), y(point.precision)];
    const set = (selector, values) => {
      const element = plot.querySelector(selector);
      for (const [name, value] of Object.entries(values)) element.setAttribute(name, value);
      return element;
    };
    set('[data-guide="x"]', { x1: px, x2: px, y1: py, y2: y(0) });
    set('[data-guide="y"]', { x1: x(0), x2: px, y1: py, y2: py });
    set(".pr-active", { cx: px, cy: py });
    const nearLeft = px < PAD.left + 70;
    set(".pr-active-label", {
      x: nearLeft ? px + 14 : px - 14,
      y: py + 24 > y(0) ? py - 14 : py + 24,
      "text-anchor": nearLeft ? "start" : "end",
    }).textContent = thresholdText(point.threshold);

    readout.innerHTML = `
      <div class="pr-readout-head"><span>Threshold</span><strong>${thresholdText(point.threshold)}</strong></div>
      <dl>
        <div><dt>Fraud caught</dt><dd class="text-good">${point.fraud_caught} <small>of ${point.fraud_total}</small></dd></div>
        <div><dt>False alarms</dt><dd class="text-warn">${formatInteger(point.false_alarms)}</dd></div>
        <div><dt>Recall</dt><dd>${formatPercent(point.recall)}</dd></div>
        <div><dt>Precision</dt><dd>${formatPercent(point.precision)}</dd></div>
      </dl>
      <p class="hint">Hover or tap the chart, or a table row.</p>`;
    onSelect?.(point);
  }

  function pick(event) {
    const box = plot.getBoundingClientRect();
    const [mx, my] = [event.clientX - box.left, event.clientY - box.top];
    const distance = (point) => Math.hypot(x(point.recall) - mx, y(point.precision) - my);
    const marker = nearestPoint(operatingPoints, distance);
    const next = marker.gap <= 14 ? marker.point : nearestPoint(points, distance).point;
    if (next !== active) show(next);
  }
  plot.addEventListener("pointermove", pick);
  plot.addEventListener("pointerdown", pick);
  plot.addEventListener("keydown", (event) => {
    const step = { ArrowRight: -1, ArrowDown: -1, ArrowLeft: 1, ArrowUp: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = nearestPoint(operatingPoints, (point) => Math.abs(point.threshold - active.threshold)).point;
    const index = operatingPoints.indexOf(current) + step;
    show(operatingPoints[Math.max(0, Math.min(operatingPoints.length - 1, index))]);
  });

  new ResizeObserver(() => {
    const next = Math.floor(plot.clientWidth);
    if (!next || next === width) return;
    width = next;
    draw();
  }).observe(plot);

  return {
    select(threshold) {
      const point = operatingPoints.find((item) => item.threshold === threshold);
      if (point && width) show(point);
    },
  };
}
