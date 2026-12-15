"""Download the Kaggle credit-card fraud dataset with kagglehub."""

from pathlib import Path
from shutil import copy2

import kagglehub


DATASET_ID = "mlg-ulb/creditcardfraud"
PROJECT_RAW_DIR = Path(__file__).resolve().parent


def download_dataset() -> Path:
    """Download and copy ``creditcard.csv`` into the project's raw-data folder."""
    cached_path = Path(kagglehub.dataset_download(DATASET_ID))
    source_file = cached_path / "creditcard.csv"
    if not source_file.is_file():
        raise FileNotFoundError(f"Expected dataset file was not found: {source_file}")

    PROJECT_RAW_DIR.mkdir(parents=True, exist_ok=True)
    destination_file = PROJECT_RAW_DIR / "creditcard.csv"
    copy2(source_file, destination_file)
    return PROJECT_RAW_DIR


if __name__ == "__main__":
    print(f"Path to dataset files: {download_dataset()}")
