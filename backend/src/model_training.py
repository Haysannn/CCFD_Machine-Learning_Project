"""Model pipeline definitions for the fraud-detection experiments."""

from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from backend.src.preprocessing import build_scaled_pipeline


def build_logistic_regression_pipeline(
    *, class_weight: str | None = None, max_iter: int = 1_000
) -> Pipeline:
    """Create a scaled Logistic Regression pipeline."""
    estimator = LogisticRegression(
        class_weight=class_weight,
        max_iter=max_iter,
        random_state=42,
    )
    return build_scaled_pipeline(estimator)


def build_linear_svm_pipeline(
    *, class_weight: str | None = None, max_iter: int = 5_000
) -> Pipeline:
    """Create a scaled linear SVM pipeline."""
    estimator = LinearSVC(
        class_weight=class_weight,
        dual=False,
        max_iter=max_iter,
        random_state=42,
    )
    return build_scaled_pipeline(estimator)
