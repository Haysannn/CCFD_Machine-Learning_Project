"""FastAPI routes for fraud-detection predictions."""

from io import BytesIO

import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from backend.models.model_loader import MODEL_PATH
from backend.shared.services.fraud_detection_service import FraudDetectionService


router = APIRouter(prefix="/api")
service = FraudDetectionService()
MAX_UPLOAD_BYTES = 5 * 1024 * 1024


@router.get("/health")
def health() -> dict[str, str]:
    """Return backend and model status."""
    return {"status": "ok", "model": MODEL_PATH.name}


@router.post("/predict")
async def predict(file: UploadFile = File(...)) -> dict:
    """Predict fraud labels for rows in an uploaded CSV file."""
    if file.content_type not in {"text/csv", "application/vnd.ms-excel", None}:
        raise HTTPException(status_code=400, detail="Upload a CSV file")

    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="CSV file must be 5 MB or smaller")

    try:
        data = pd.read_csv(BytesIO(contents))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read CSV: {exc}") from exc

    if len(data) > 1_000:
        raise HTTPException(status_code=400, detail="Upload at most 1,000 rows")
    if data.empty:
        raise HTTPException(status_code=400, detail="CSV contains no rows")

    try:
        predictions = service.predict(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"count": len(predictions), "predictions": predictions.to_dict(orient="records")}
