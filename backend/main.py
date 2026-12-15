"""FastAPI app: prediction routes, saved results, sample rows and the web page."""

from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from backend.shared.api.predict_routes import router, service


PROJECT_ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIR = PROJECT_ROOT / "frontend" / "src"
SAMPLE_PATH = PROJECT_ROOT / "backend" / "data" / "sample" / "sample_transactions.csv"

RESULTS = {
    "dataset": {
        "name": "European Credit Card Fraud Detection (ULB, September 2013)",
        "transactions": 283_726,
        "duplicates_removed": 1_081,
        "features": 30,
        "test_size": 0.2,
        "random_state": 42,
    },
    "models": [
        {
            "name": "Logistic Regression",
            "class_weight": None,
            "selected": True,
            "precision": 0.8462,
            "recall": 0.5789,
            "f1": 0.6875,
            "average_precision": 0.6920,
            "confusion_matrix": [[56641, 10], [40, 55]],
        },
        {
            "name": "Logistic Regression",
            "class_weight": "balanced",
            "precision": 0.0564,
            "recall": 0.8737,
            "f1": 0.1059,
            "average_precision": 0.6719,
            "confusion_matrix": [[55262, 1389], [12, 83]],
        },
        {
            "name": "Linear SVM",
            "class_weight": None,
            "precision": 0.8689,
            "recall": 0.5579,
            "f1": 0.6795,
            "average_precision": 0.7150,
            "confusion_matrix": [[56643, 8], [42, 53]],
        },
        {
            "name": "Linear SVM",
            "class_weight": "balanced",
            "precision": 0.0706,
            "recall": 0.8737,
            "f1": 0.1307,
            "average_precision": 0.6482,
            "confusion_matrix": [[55559, 1092], [12, 83]],
        },
    ],
}

app = FastAPI(title="Credit Card Fraud Detection")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(router)


@app.get("/api/results")
def results() -> dict:
    """Return the saved comparison of the four model runs."""
    return RESULTS


@app.get("/api/sample")
def sample() -> dict:
    """Return predictions for the saved sample rows."""
    if not SAMPLE_PATH.is_file():
        raise HTTPException(status_code=404, detail="Sample file was not found")

    predictions = service.predict(pd.read_csv(SAMPLE_PATH))
    return {"count": len(predictions), "predictions": predictions.to_dict(orient="records")}


@app.get("/", include_in_schema=False)
def index() -> RedirectResponse:
    return RedirectResponse("/pages/index.html")


app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
