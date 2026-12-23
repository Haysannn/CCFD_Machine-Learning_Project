# Credit Card Fraud Detection

**Detecting fraudulent card transactions with Logistic Regression and Linear SVM.**

We train two supervised classifiers on real, labelled card transactions and compare ordinary training with class-weighted training. Fraud is only about 0.17% of the data, so we judge the models on precision, recall, F1 and average precision rather than accuracy. A web demo shows the results and lets us run the final model on sample or uploaded transactions.

## Problem

Fraud causes financial loss for cardholders and payment providers. Machine learning can learn patterns from past labelled transactions and flag new ones that look like known fraud.

> **How effectively can Logistic Regression and Linear SVM detect fraudulent transactions in a highly imbalanced dataset, and how does class weighting affect their results?**

The hard part is the imbalance. A model that calls every transaction legitimate is about 99.83% accurate and catches no fraud at all.

### Rules

These stay the same for every model run.

| Item       | Value                                                                           |
| ---------- | ------------------------------------------------------------------------------- |
| Dataset    | European Credit Card Fraud Detection (ULB, September 2013)                      |
| Target     | `Class`: 0 = legitimate, 1 = fraud                                              |
| Duplicates | Exact duplicate rows are removed before splitting                               |
| Split      | Stratified 60/20/20 train/validation/test; seeds 43 for validation and 42 for test |
| Scaling    | `StandardScaler` inside a scikit-learn `Pipeline`; test rows stay out of fitting |
| Selection  | Highest F1 on validation data; test data stays out of selection                 |
| Test set   | The same held-out test rows for every model, excluded from training              |

### Model runs

| Run   | Model                    | Imbalance handling        |
| ----- | ------------------------ | ------------------------- |
| **1** | Logistic Regression      | None (default)            |
| **2** | Logistic Regression      | `class_weight='balanced'` |
| **3** | Linear SVM (`LinearSVC`) | None (default)            |
| **4** | Linear SVM (`LinearSVC`) | `class_weight='balanced'` |

## Objectives

1. **Understand the data.** Describe the dataset and its fraud/legitimate class distribution.
2. **Prepare it safely.** Use a reproducible, leakage-free train/validation/test workflow.
3. **Train two models.** Logistic Regression and Linear SVM, each with and without class weights.
4. **Evaluate them fairly.** Precision, recall, F1, average precision and a confusion matrix on the same test set.
5. **Conclude honestly.** Pick the better model for our goal and explain its limitations.

## Approach

|                       | Logistic Regression                                   | Linear SVM                                                     |
| --------------------- | ----------------------------------------------------- | -------------------------------------------------------------- |
| **Role**              | Simple, interpretable baseline                        | Comparison model                                               |
| **How it works**      | Estimates the probability that a transaction is fraud | Learns a separating boundary between the classes               |
| **Score used for AP** | `predict_proba(X)[:, 1]`                              | `decision_function(X)`                                         |
| **Practical note**    | Scale features; raise `max_iter` if it warns          | Use `LinearSVC`, not `SVC(kernel="linear")`, on this many rows |

| Metric            | Tells us                                         | Priority  |
| ----------------- | ------------------------------------------------ | --------- |
| Recall            | How much of the real fraud we caught             | High      |
| Precision         | How many of our alerts were real fraud           | High      |
| F1-score          | Balance of precision and recall                  | High      |
| Average precision | Precision-recall trade-off across all thresholds | High      |
| Confusion matrix  | Caught fraud, missed fraud, false alarms         | Required  |
| Accuracy          | Overall correctness; misleading here             | Secondary |

## Architecture

```text
Browser (HTML, CSS, JavaScript)
  ├── GET /api/results  ── saved evaluation metrics
  ├── GET /api/sample   ── bundled sample CSV + model predictions
  └── POST /api/predict ── uploaded CSV + model predictions
                              │
                         FastAPI service
                              │
                 saved scikit-learn pipeline
                 StandardScaler → Logistic Regression
```

FastAPI serves the frontend and JSON API from the same origin. The prediction
service checks that all 30 expected feature columns are present, then returns
each input row with a predicted class and fraud probability.

## Web demo

- **See the results:** the comparison table and confusion matrices for all four runs.
- **Try a sample:** run the model on 20 saved test rows, including some fraud.
- **Upload a CSV** with the dataset's columns (`Time`, `V1`–`V28`, `Amount`) and see each row marked legitimate or fraud.

| Part     | Built with                     | Job                                                           |
| -------- | ------------------------------ | ------------------------------------------------------------- |
| Frontend | HTML, CSS, JavaScript          | The page: results, sample button, upload, predictions table   |
| Backend  | Python, FastAPI, Uvicorn       | Loads the saved pipeline, checks uploads, returns predictions |
| Model    | `backend/models/final_pipeline.joblib` | Saved StandardScaler and Logistic Regression pipeline |

| Route               | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `GET /api/health`   | Server status and model name                       |
| `GET /api/results`  | The saved comparison results                       |
| `GET /api/sample`   | Predictions for the saved sample rows              |
| `POST /api/predict` | Predictions for a CSV up to 5 MB and 1,000 rows |

The backend also serves the frontend, so the whole demo runs from one address. It is an educational prototype: it never asks for card numbers, names or other real card details, and it does not retrain the model.

Open the local demo at <http://localhost:8000> after starting the backend.

## Data

| File | Description |
| --- | --- |
| `backend/data/raw/creditcard.csv` | Downloaded dataset; not included in the repository. |
| `backend/data/sample/sample_transactions.csv` | Bundled transaction rows used by the demo. |

To download it with the project helper, run:

```bash
python backend/data/raw/download_dataset.py
```

The raw CSV is ignored by Git. The helper downloads the public Kaggle dataset
and places `creditcard.csv` in `backend/data/raw/`.

## Tools

- **Python 3** and **Google Colab** or **Jupyter**: coding environment
- **Pandas** and **NumPy**: loading and preparing data
- **Matplotlib** and **Seaborn**: charts and confusion matrices
- **scikit-learn**: pipelines, splitting, models and metrics
- **Joblib**: saving the final pipeline
- **FastAPI** and **Uvicorn**: Backend
- **HTML, CSS and JavaScript**: Frontend

## Notebooks

- [`exploratory_data_analysis.ipynb`](notebooks/exploratory_data_analysis.ipynb): validates the source data and explores duplicates, class balance, transaction amount/time, and feature correlations.
- [`model_training_evaluation.ipynb`](notebooks/model_training_evaluation.ipynb): runs validation-based model selection, reports the untouched test results and threshold trade-offs, and regenerates the saved pipeline and demo samples.
- [`deployment_api_demo.ipynb`](notebooks/deployment_api_demo.ipynb): calls the running API, scores a single transaction and the labeled sample CSV, and compares sample endpoint predictions with uploaded predictions.

The EDA and training/evaluation notebooks need the downloaded dataset. The API notebook needs the saved artifacts and a running FastAPI server.

## Getting started

```bash
pip install -r requirements.txt
```

Run the web demo, then open <http://localhost:8000>:

```bash
uvicorn backend.main:app --reload
```

The API documentation is available at <http://localhost:8000/docs>. The saved
model is included, so downloading the full dataset is not needed to start the
demo. After downloading the dataset, regenerate the API results and Markdown
evaluation report with:

```bash
python -m backend.src.experiments
```

Then retrain the selected pipeline and regenerate the held-out demo samples:

```bash
python -m backend.models.train_final_model
```

The training command also writes `backend/models/final_pipeline_metadata.json`
with the dataset and model SHA-256 hashes, split sizes, selected validation
score, estimator settings, and package versions.

## Tests

Install the development dependencies and run the backend and frontend suites:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest backend/tests -q
npm test --prefix frontend
```

## Results

After removing 1,081 exact duplicate rows, the dataset contains 283,726
transactions: 283,253 legitimate (99.833%) and 473 fraud (0.167%). The
held-out test set contains 56,746 transactions, including 95 fraud cases.
The unweighted Logistic Regression pipeline is selected by the highest
validation F1 (0.7531). On the untouched test set it has F1 0.6875, precision
0.8462 and recall 0.5789. The unweighted Linear SVM has the highest test
average precision (0.7150). Full metrics and confusion matrices are in
[`docs/results/model_evaluation.md`](docs/results/model_evaluation.md), and the
results page displays the same comparison and validation threshold trade-offs.
The demo keeps the default 0.5 threshold because this project has no specified
manual-review capacity or cost target for missed fraud.

## Limitations

- The data covers only two days in September 2013, from European cardholders.
- `V1`–`V28` are anonymised PCA components, so we cannot explain what they mean.
- Fraud patterns change over time and across regions, so results here do not prove real-world performance.
- This is a prototype for project studies, not a banking system, and must not be used for real payment decisions.
- The demo runs a saved model on rows in the dataset's format; it cannot score real card transactions.

## Project structure

```text
backend/
  data/sample/             Bundled demo transactions
  data/results/            Machine-readable experiment output served by the API
  models/                  Saved pipeline, provenance metadata and training script
  shared/                  FastAPI routes and prediction service
  src/                     Reusable preprocessing and evaluation code
  main.py                  FastAPI application entry point
frontend/src/              Static app, components, styles and presets
docs/results/              Model metrics and confusion matrices
notebooks/                 EDA, model evaluation and API walkthrough notebooks
requirements.txt           Python dependencies
```

## Team

- Eang Haysan
- Kong Visal
- Hong Layeang
- Soun Sokhunmony

Machine Learning course, Year 4<br>
Lecturer: Ms. Monirath Sokchovy

## References

1. Machine Learning Group, ULB. _Credit Card Fraud Detection_ dataset, Kaggle. https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud
2. BERD Data Portal. _Credit Card Fraud Detection_ dataset record (Worldline and ULB). https://berd-platform.de/records/qcqqe-g6q16
3. scikit-learn documentation: `LogisticRegression`, `LinearSVC`, `Pipeline`, and metrics (precision, recall, F1, average precision).
4. FastAPI documentation: request files and static files. https://fastapi.tiangolo.com
