"""Load the trained fraud-detection pipeline for backend inference."""

from pathlib import Path

import joblib


MODEL_PATH = Path(__file__).resolve().parent / "final_pipeline.joblib"


def load_model(model_path: str | Path = MODEL_PATH):
    """Load and return a saved scikit-learn pipeline."""
    path = Path(model_path)
    if not path.is_file():
        raise FileNotFoundError(f"Saved model was not found: {path}")
    return joblib.load(path)
