import asyncio

import httpx
import numpy as np
import pandas as pd
import pytest

from backend.main import RESULTS, app
from backend.shared.api import predict_routes
from backend.shared.services.fraud_detection_service import (
    FEATURE_COLUMNS,
    FraudDetectionService,
)


class ASGISyncClient:
    """Small synchronous wrapper around HTTPX's ASGI transport."""

    def __init__(self, application):
        self.transport = httpx.ASGITransport(app=application)

    def request(self, method, path, **kwargs):
        async def send():
            async with httpx.AsyncClient(
                transport=self.transport,
                base_url="http://testserver",
            ) as client:
                return await client.request(method, path, **kwargs)

        return asyncio.run(send())

    def get(self, path, **kwargs):
        return self.request("GET", path, **kwargs)

    def post(self, path, **kwargs):
        return self.request("POST", path, **kwargs)


class StubModel:
    def predict(self, features):
        return np.zeros(len(features), dtype=int)

    def predict_proba(self, features):
        return np.tile([0.9, 0.1], (len(features), 1))


@pytest.fixture
def client(monkeypatch):
    service = FraudDetectionService(StubModel())
    monkeypatch.setattr(predict_routes, "service", service)
    from backend import main

    monkeypatch.setattr(main, "service", service)
    return ASGISyncClient(app)


def csv_content(rows=1, invalid_value=None):
    row = {column: float(index) for index, column in enumerate(FEATURE_COLUMNS)}
    if invalid_value is not None:
        row["V7"] = invalid_value
    return pd.DataFrame([row] * rows).to_csv(index=False).encode("utf-8")


def test_health_and_results_endpoints(client):
    health = client.get("/api/health")
    results = client.get("/api/results")

    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert results.status_code == 200
    assert results.json() == RESULTS
    assert len(results.json()["models"]) == 4
    assert sum(model["selected"] for model in results.json()["models"]) == 1
    assert len(results.json()["threshold_analysis"]["operating_points"]) == 7
    assert len(results.json()["threshold_analysis"]["precision_recall_curve"]) <= 250


def test_sample_endpoint_returns_labeled_predictions(client):
    response = client.get("/api/sample")

    assert response.status_code == 200
    assert response.json()["count"] == 20
    assert all("Class" in row and "prediction" in row for row in response.json()["predictions"])


def test_predict_endpoint_accepts_valid_csv(client):
    response = client.post(
        "/api/predict",
        files={"file": ("transactions.csv", csv_content(), "text/csv")},
    )

    assert response.status_code == 200
    assert response.json()["count"] == 1
    assert response.json()["predictions"][0]["fraud_probability"] == pytest.approx(0.1)


def test_predict_endpoint_rejects_bad_values_and_row_overflow(client):
    invalid = client.post(
        "/api/predict",
        files={"file": ("transactions.csv", csv_content(invalid_value="bad"), "text/csv")},
    )
    too_many = client.post(
        "/api/predict",
        files={"file": ("transactions.csv", csv_content(rows=1001), "text/csv")},
    )

    assert invalid.status_code == 400
    assert "V7" in invalid.json()["detail"]
    assert too_many.status_code == 400
    assert "1,000 rows" in too_many.json()["detail"]


def test_predict_endpoint_rejects_upload_over_byte_limit(client):
    content = b"Time,V1\n" + b"x" * (5 * 1024 * 1024)

    response = client.post(
        "/api/predict",
        files={"file": ("large.csv", content, "text/csv")},
    )

    assert response.status_code == 400
    assert "5 MB" in response.json()["detail"]
