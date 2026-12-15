import { getResults } from "../shared/api/client.js";

export const METRICS = [
  { key: "precision", label: "Precision" },
  { key: "recall", label: "Recall" },
  { key: "f1", label: "F1" },
  { key: "average_precision", label: "Avg. precision" },
];

export function runLabel(model) {
  return model.class_weight ? `${model.name} (${model.class_weight})` : model.name;
}

export function splitMatrix([[tn, fp], [fn, tp]]) {
  return { tn, fp, fn, tp, legit: tn + fp, fraud: fn + tp, total: tn + fp + fn + tp };
}

export function bestByMetric(models) {
  return Object.fromEntries(
    METRICS.map(({ key }) => [key, Math.max(...models.map((model) => model[key]))]),
  );
}

export async function loadResults() {
  const data = await getResults();
  const models = data.models.map((model, index) => ({
    ...model,
    run: index + 1,
    label: runLabel(model),
    matrix: splitMatrix(model.confusion_matrix),
    selected: Boolean(model.selected),
  }));
  const test = models[0]?.matrix;
  return {
    ...data,
    models,
    best: bestByMetric(models),
    testRows: test?.total ?? 0,
    testFraud: test?.fraud ?? 0,
  };
}
