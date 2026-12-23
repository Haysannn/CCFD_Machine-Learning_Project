"""Application service for fraud predictions."""

import numpy as np
import pandas as pd

from backend.models.model_loader import load_model


FEATURE_COLUMNS = ["Time", *[f"V{i}" for i in range(1, 29)], "Amount"]


class FraudDetectionService:
    """Validate transaction data and run the saved fraud pipeline."""

    def __init__(self, model=None):
        self.model = model or load_model()

    def predict(self, transactions: pd.DataFrame) -> pd.DataFrame:
        """Return predictions and fraud probabilities for transaction rows."""
        if transactions.empty:
            raise ValueError("CSV contains no rows")

        missing = [column for column in FEATURE_COLUMNS if column not in transactions]
        if missing:
            raise ValueError(f"Missing required columns: {', '.join(missing)}")

        features = transactions.loc[:, FEATURE_COLUMNS].apply(pd.to_numeric, errors="coerce")
        invalid = features.isna() | ~np.isfinite(features.to_numpy(dtype=float))
        invalid_columns = features.columns[invalid.any(axis=0)].tolist()
        if invalid_columns:
            raise ValueError(
                "Feature values must be finite numbers; check columns: "
                f"{', '.join(invalid_columns)}"
            )

        predictions = self.model.predict(features)
        probabilities = self.model.predict_proba(features)[:, 1]

        result = transactions.copy()
        result["prediction"] = predictions.astype(int)
        result["fraud_probability"] = probabilities.astype(float)
        return result
