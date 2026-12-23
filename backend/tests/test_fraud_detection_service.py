import numpy as np
import pandas as pd
import pytest

from backend.shared.services.fraud_detection_service import (
    FEATURE_COLUMNS,
    FraudDetectionService,
)


class StubModel:
    def predict(self, features):
        return np.zeros(len(features), dtype=int)

    def predict_proba(self, features):
        return np.tile([0.9, 0.1], (len(features), 1))


def transaction_frame():
    return pd.DataFrame([{column: float(index) for index, column in enumerate(FEATURE_COLUMNS)}])


def test_predict_preserves_input_and_adds_output_columns():
    source = transaction_frame().assign(Class=1)

    result = FraudDetectionService(StubModel()).predict(source)

    assert result.loc[0, "Class"] == 1
    assert result.loc[0, "prediction"] == 0
    assert result.loc[0, "fraud_probability"] == pytest.approx(0.1)
    assert list(source.columns) == [*FEATURE_COLUMNS, "Class"]


def test_predict_rejects_empty_rows_and_missing_features():
    service = FraudDetectionService(StubModel())

    with pytest.raises(ValueError, match="contains no rows"):
        service.predict(pd.DataFrame(columns=FEATURE_COLUMNS))

    incomplete = transaction_frame().drop(columns="V4")
    with pytest.raises(ValueError, match="Missing required columns: V4"):
        service.predict(incomplete)


@pytest.mark.parametrize("value", ["not-a-number", np.nan, np.inf, -np.inf])
def test_predict_rejects_non_numeric_or_non_finite_features(value):
    transactions = transaction_frame()
    transactions["V7"] = pd.Series([value], dtype=object)

    with pytest.raises(ValueError, match="V7"):
        FraudDetectionService(StubModel()).predict(transactions)
