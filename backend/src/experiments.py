"""Reproducible model selection, test evaluation and report generation."""

import json
from pathlib import Path

from backend.src.evaluation import evaluate_model
from backend.src.model_training import (
    build_linear_svm_pipeline,
    build_logistic_regression_pipeline,
)
from backend.src.preprocessing import (
    load_dataset,
    remove_exact_duplicates,
    split_features_target,
    split_train_validation_test,
)


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATASET_DIR = PROJECT_ROOT / "backend" / "data" / "raw"
DEFAULT_RESULTS_PATH = PROJECT_ROOT / "backend" / "data" / "results" / "model_results.json"
DEFAULT_REPORT_PATH = PROJECT_ROOT / "docs" / "results" / "model_evaluation.md"

MODEL_LABELS = {
    "logistic_regression": ("Logistic Regression", None),
    "logistic_regression_balanced": ("Logistic Regression", "balanced"),
    "linear_svm": ("Linear SVM", None),
    "linear_svm_balanced": ("Linear SVM", "balanced"),
}


def build_candidate_models():
    """Create the four required classifier configurations in stable order."""
    return {
        "logistic_regression": build_logistic_regression_pipeline(),
        "logistic_regression_balanced": build_logistic_regression_pipeline(
            class_weight="balanced"
        ),
        "linear_svm": build_linear_svm_pipeline(),
        "linear_svm_balanced": build_linear_svm_pipeline(class_weight="balanced"),
    }


def select_model_on_validation(X_train, X_validation, y_train, y_validation):
    """Fit candidates on training rows and choose the highest validation F1."""
    models = build_candidate_models()
    validation_results = {}
    for name, model in models.items():
        model.fit(X_train, y_train)
        validation_results[name] = evaluate_model(model, X_validation, y_validation)

    selected_name = max(models, key=lambda name: validation_results[name]["f1"])
    return selected_name, validation_results


def run_required_experiments(dataset_dir: str | Path = DEFAULT_DATASET_DIR) -> dict:
    """Select using validation data, then evaluate all candidates on one test set.

    The test partition is created with the project's original stratified
    ``random_state=42`` split. Candidate selection uses a separate validation
    partition drawn only from the remaining 80% of the cleaned dataset.
    """
    raw = load_dataset(dataset_dir)
    data = remove_exact_duplicates(raw)
    features, target = split_features_target(data)
    (
        X_train,
        X_validation,
        X_train_validation,
        X_test,
        y_train,
        y_validation,
        y_train_validation,
        y_test,
    ) = split_train_validation_test(features, target)

    selected_name, validation_results = select_model_on_validation(
        X_train, X_validation, y_train, y_validation
    )

    test_results = {}
    for name, model in build_candidate_models().items():
        model.fit(X_train_validation, y_train_validation)
        test_results[name] = evaluate_model(model, X_test, y_test)

    return {
        "dataset": {
            "name": "European Credit Card Fraud Detection (ULB, September 2013)",
            "transactions": len(data),
            "duplicates_removed": len(raw) - len(data),
            "features": features.shape[1],
            "training_size": len(X_train) / len(data),
            "validation_size": len(X_validation) / len(data),
            "test_size": len(X_test) / len(data),
            "random_state": 42,
            "validation_random_state": 43,
        },
        "selection": {
            "metric": "f1",
            "partition": "validation",
            "selected_model": selected_name,
            "validation_f1": validation_results[selected_name]["f1"],
            "validation_results": validation_results,
        },
        "split_rows": {
            "training_rows_for_selection": len(X_train),
            "validation_rows": len(X_validation),
            "training_rows_for_test_evaluation": len(X_train_validation),
            "test_rows": len(X_test),
        },
        "models": [
            {
                "name": MODEL_LABELS[name][0],
                "class_weight": MODEL_LABELS[name][1],
                "selected": name == selected_name,
                **test_results[name],
            }
            for name in MODEL_LABELS
        ],
    }


def render_markdown_report(results: dict) -> str:
    """Render the human-readable evaluation report from saved experiment data."""
    dataset = results["dataset"]
    selection = results["selection"]
    split = results["split_rows"]
    validation = selection["validation_results"]
    model_keys = list(MODEL_LABELS)

    lines = [
        "# Model evaluation",
        "",
        f"Exact duplicate rows were removed first, leaving {dataset['transactions']:,} transactions.",
        f"The stratified split has {split['training_rows_for_selection']:,} training rows, "
        f"{split['validation_rows']:,} validation rows and {split['test_rows']:,} held-out test rows.",
        f"The test partition uses `random_state={dataset['random_state']}`; the validation split uses "
        f"`random_state={dataset['validation_random_state']}`. Scaling is fitted inside each pipeline "
        "using fitting rows only.",
        "",
        f"Candidates are selected by highest validation {selection['metric'].upper()} at the default 0.5 "
        f"threshold. The selected model is `{selection['selected_model']}` and is then refitted on the "
        "combined training and validation rows. Final test results below are held out from selection.",
        "",
        "## Validation F1 used for model selection",
        "",
        "| Model | Validation F1 |",
        "| --- | ---: |",
    ]
    for key in model_keys:
        name, class_weight = MODEL_LABELS[key]
        label = f"{name} (`balanced`)" if class_weight else name
        value = validation[key]["f1"]
        marker = " **(selected)**" if key == selection["selected_model"] else ""
        lines.append(f"| {label} | {value:.4f}{marker} |")

    lines += [
        "",
        "## Held-out test results",
        "",
        "| Model | Precision | Recall | F1 | Average precision |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for model in results["models"]:
        label = (
            f"{model['name']} (`balanced`)"
            if model["class_weight"]
            else model["name"]
        )
        lines.append(
            f"| {label} | {model['precision']:.4f} | {model['recall']:.4f} | "
            f"{model['f1']:.4f} | {model['average_precision']:.4f} |"
        )

    lines += [
        "",
        "## Confusion matrices",
        "",
        "Rows are actual classes `[legitimate, fraud]`; columns are predicted classes.",
        "",
        "| Model | Confusion matrix |",
        "| --- | --- |",
    ]
    for model in results["models"]:
        label = (
            f"{model['name']} (`balanced`)"
            if model["class_weight"]
            else model["name"]
        )
        matrix = json.dumps(model["confusion_matrix"], separators=(",", ": "))
        lines.append(f"| {label} | `{matrix}` |")

    selected = next(model for model in results["models"] if model["selected"])
    selected_matrix = selected["confusion_matrix"]
    caught = selected_matrix[1][1]
    fraud_count = selected_matrix[1][0] + caught
    false_alarms = selected_matrix[0][1]
    best_ap = max(results["models"], key=lambda model: model["average_precision"])
    balanced = [model for model in results["models"] if model["class_weight"]]
    balanced_caught = max(model["confusion_matrix"][1][1] for model in balanced)
    balanced_alarms = min(model["confusion_matrix"][0][1] for model in balanced)

    lines += [
        "",
        "## Conclusion",
        "",
        "The model choice was made using validation F1, not test performance. On the held-out test set, "
        f"the selected model caught {caught} of {fraud_count} fraud cases with {false_alarms} false alarms. "
        f"{best_ap['name']} has the highest test average precision ({best_ap['average_precision']:.4f}). "
        f"The balanced models catch up to {balanced_caught} fraud cases and generate at least "
        f"{balanced_alarms:,} false alarms. The preferred operating point depends on the cost of missed "
        "fraud versus manual review.",
        "",
        "The demo pipeline is fitted on the combined training and validation partitions and excludes "
        "every test row. Its labeled demo rows come from the held-out test partition. The demo subset "
        "intentionally contains five fraud examples and is not representative of the real class rate.",
        "",
    ]
    return "\n".join(lines)


def save_experiment_results(
    dataset_dir: str | Path = DEFAULT_DATASET_DIR,
    results_path: str | Path = DEFAULT_RESULTS_PATH,
    report_path: str | Path = DEFAULT_REPORT_PATH,
) -> dict:
    """Run the comparison and write the JSON source plus Markdown report."""
    results = run_required_experiments(dataset_dir)
    results_destination = Path(results_path)
    report_destination = Path(report_path)
    results_destination.parent.mkdir(parents=True, exist_ok=True)
    report_destination.parent.mkdir(parents=True, exist_ok=True)
    results_destination.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    report_destination.write_text(render_markdown_report(results), encoding="utf-8")
    return results


if __name__ == "__main__":
    saved = save_experiment_results()
    print(f"Saved experiment data to: {DEFAULT_RESULTS_PATH}")
    print(f"Updated evaluation report: {DEFAULT_REPORT_PATH}")
    print(f"Selected model by validation F1: {saved['selection']['selected_model']}")
