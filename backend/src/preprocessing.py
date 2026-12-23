"""Dataset loading utilities for the fraud-detection project."""

from pathlib import Path

import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


TARGET_COLUMN = "Class"


def load_dataset(dataset_dir: str | Path) -> pd.DataFrame:
    """Load ``creditcard.csv`` from a KaggleHub dataset directory.

    Parameters
    ----------
    dataset_dir:
        Directory returned by ``kagglehub.dataset_download``.
    """
    dataset_path = Path(dataset_dir) / "creditcard.csv"
    if not dataset_path.is_file():
        raise FileNotFoundError(f"Dataset file was not found: {dataset_path}")

    data = pd.read_csv(dataset_path)
    if TARGET_COLUMN not in data.columns:
        raise ValueError(f"Dataset must contain the target column: {TARGET_COLUMN}")

    return data


def split_features_target(data: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    """Separate transaction features from the fraud label."""
    if TARGET_COLUMN not in data.columns:
        raise ValueError(f"Dataset must contain the target column: {TARGET_COLUMN}")

    features = data.drop(columns=TARGET_COLUMN)
    target = data[TARGET_COLUMN]
    return features, target


def remove_exact_duplicates(data: pd.DataFrame) -> pd.DataFrame:
    """Remove identical transaction rows and reset the DataFrame index."""
    return data.drop_duplicates().reset_index(drop=True)


def split_train_test(
    features: pd.DataFrame,
    target: pd.Series,
    *,
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]:
    """Create a reproducible stratified train/test split."""
    return train_test_split(
        features,
        target,
        test_size=test_size,
        random_state=random_state,
        stratify=target,
    )


def split_train_validation_test(
    features: pd.DataFrame,
    target: pd.Series,
    *,
    test_size: float = 0.2,
    validation_share_of_training: float = 0.25,
    random_state: int = 42,
    validation_random_state: int = 43,
) -> tuple[
    pd.DataFrame,
    pd.DataFrame,
    pd.DataFrame,
    pd.DataFrame,
    pd.Series,
    pd.Series,
    pd.Series,
    pd.Series,
]:
    """Create stratified train, validation and untouched test partitions.

    The test partition is created first, preserving the project's original
    random_state=42 test rows. Validation is then split from the remaining
    training partition and can be used for model selection.
    """
    X_train_validation, X_test, y_train_validation, y_test = split_train_test(
        features,
        target,
        test_size=test_size,
        random_state=random_state,
    )
    X_train, X_validation, y_train, y_validation = train_test_split(
        X_train_validation,
        y_train_validation,
        test_size=validation_share_of_training,
        random_state=validation_random_state,
        stratify=y_train_validation,
    )
    return (
        X_train,
        X_validation,
        X_train_validation,
        X_test,
        y_train,
        y_validation,
        y_train_validation,
        y_test,
    )


def build_scaled_pipeline(estimator) -> Pipeline:
    """Build a pipeline that scales features before fitting an estimator."""
    return Pipeline(
        steps=[
            ("scaler", StandardScaler()),
            ("model", estimator),
        ]
    )
