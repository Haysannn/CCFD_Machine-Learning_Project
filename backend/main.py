"""FastAPI app: prediction routes, saved results, sample rows and the web page."""

import json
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

RESULTS_PATH = PROJECT_ROOT / "backend" / "data" / "results" / "model_results.json"
with RESULTS_PATH.open(encoding="utf-8") as results_file:
    RESULTS = json.load(results_file)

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
