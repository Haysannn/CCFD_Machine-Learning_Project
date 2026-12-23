"""Train and save the selected fraud-detection pipeline."""

from datetime import datetime, timezone
import json
import platform
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn

from backend.src.experiments import build_candidate_models, select_model_on_validation
from backend.src.provenance import sha256_file
from backend.src.preprocessing import (
    load_dataset,
    remove_exact_duplicates,
    split_features_target,
    split_train_validation_test,
)


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_DIR = PROJECT_ROOT / "backend" / "data" / "raw"
MODEL_PATH = PROJECT_ROOT / "backend" / "models" / "final_pipeline.joblib"
SAMPLE_PATH = PROJECT_ROOT / "backend" / "data" / "sample" / "sample_transactions.csv"
PRESET_PATH = PROJECT_ROOT / "frontend" / "src" / "data" / "samples.json"


def make_demo_samples(X_test: pd.DataFrame, y_test: pd.Series) -> pd.DataFrame:
    """Select a deterministic, labeled demo subset from the untouched test set."""
    test_rows = X_test.copy()
    test_rows["Class"] = y_test
    legitimate = test_rows.loc[test_rows["Class"] == 0].sample(n=15, random_state=42)
    fraud = test_rows.loc[test_rows["Class"] == 1].sample(n=5, random_state=42)
    return pd.concat([legitimate, fraud]).sample(frac=1, random_state=42).reset_index(drop=True)


def train_and_save(output_path: str | Path = MODEL_PATH) -> Path:
    """Select on validation, fit on 80%, and save test-only demo rows."""
    data = remove_exact_duplicates(load_dataset(DATASET_DIR))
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

    selected_name, validation_results, _ = select_model_on_validation(
        X_train, X_validation, y_train, y_validation
    )
    pipeline = build_candidate_models()[selected_name]
    pipeline.fit(X_train_validation, y_train_validation)

    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, destination)

    dataset_path = DATASET_DIR / "creditcard.csv"
    estimator = pipeline.named_steps["model"]
    metadata = {
        "artifact": destination.name,
        "artifact_sha256": sha256_file(destination),
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "dataset_id": "mlg-ulb/creditcardfraud",
            "file": dataset_path.name,
            "sha256": sha256_file(dataset_path),
            "raw_rows": len(load_dataset(DATASET_DIR)),
            "cleaned_rows": len(data),
        },
        "selection": {
            "model": selected_name,
            "metric": "validation_f1",
            "validation_f1": validation_results[selected_name]["f1"],
            "probability_threshold": 0.5,
        },
        "split": {
            "training_rows_for_selection": len(X_train),
            "validation_rows": len(X_validation),
            "rows_used_for_final_fit": len(X_train_validation),
            "test_rows_excluded_from_fit": len(X_test),
            "test_random_state": 42,
            "validation_random_state": 43,
        },
        "pipeline": {
            "steps": [name for name, _ in pipeline.steps],
            "estimator": type(estimator).__name__,
            "class_weight": estimator.class_weight,
            "parameters": {
                "max_iter": estimator.max_iter,
                "random_state": estimator.random_state,
            },
        },
        "software": {
            "python": platform.python_version(),
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
            "joblib": joblib.__version__,
        },
    }
    metadata_path = destination.with_name(f"{destination.stem}_metadata.json")
    metadata_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")

    samples = make_demo_samples(X_test, y_test)
    SAMPLE_PATH.parent.mkdir(parents=True, exist_ok=True)
    samples.to_csv(SAMPLE_PATH, index=False)
    PRESET_PATH.parent.mkdir(parents=True, exist_ok=True)
    featured = pd.concat(
        [
            samples.loc[samples["Class"] == 0].sample(n=7, random_state=43),
            samples.loc[samples["Class"] == 1],
        ]
    ).sample(frac=1, random_state=43)
    featured.to_json(PRESET_PATH, orient="records", indent=2)

    print(f"Selected on validation F1: {selected_name}")
    print(f"Saved {len(samples)} unseen labeled demo rows to: {SAMPLE_PATH}")
    print(f"Saved model provenance to: {metadata_path}")
    return destination


if __name__ == "__main__":
    print(f"Saved final pipeline to: {train_and_save()}")
