"""Train and save the selected fraud-detection pipeline."""

from pathlib import Path

import joblib

from backend.src.model_training import build_logistic_regression_pipeline
from backend.src.preprocessing import (
    load_dataset,
    remove_exact_duplicates,
    split_features_target,
)


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_DIR = PROJECT_ROOT / "backend" / "data" / "raw"
MODEL_PATH = PROJECT_ROOT / "backend" / "models" / "final_pipeline.joblib"


def train_and_save(output_path: str | Path = MODEL_PATH) -> Path:
    """Fit the selected pipeline on all cleaned data and save it."""
    data = remove_exact_duplicates(load_dataset(DATASET_DIR))
    features, target = split_features_target(data)
    pipeline = build_logistic_regression_pipeline()
    pipeline.fit(features, target)

    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, destination)
    return destination


if __name__ == "__main__":
    print(f"Saved final pipeline to: {train_and_save()}")
