"""Evaluation utilities for fraud-detection models."""

from typing import Any

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)


def evaluate_model(model, features, target) -> dict[str, Any]:
    """Evaluate a fitted binary classifier on a held-out test set."""
    predictions = model.predict(features)
    if hasattr(model, "predict_proba"):
        scores = model.predict_proba(features)[:, 1]
    else:
        scores = model.decision_function(features)

    matrix = confusion_matrix(target, predictions, labels=[0, 1])
    return {
        "accuracy": float(accuracy_score(target, predictions)),
        "precision": float(precision_score(target, predictions, zero_division=0)),
        "recall": float(recall_score(target, predictions, zero_division=0)),
        "f1": float(f1_score(target, predictions, zero_division=0)),
        "average_precision": float(average_precision_score(target, scores)),
        "confusion_matrix": np.asarray(matrix).tolist(),
    }
