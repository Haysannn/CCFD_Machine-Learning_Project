# Credit Card Fraud Detection

**Detecting fraudulent card transactions with Logistic Regression and Linear SVM.**

We train two supervised classifiers on real, labelled card transactions and compare ordinary training with class-weighted training. Fraud is only about 0.17% of the data, so we judge the models on precision, recall, F1 and average precision. Not on accuracy. A web demo will shows our results and lets us test run the final model on sample or uploaded transactions.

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
| Split      | Stratified 80/20 train/test, `random_state=42`                                  |
| Scaling    | `StandardScaler` inside a scikit-learn `Pipeline`, fitted on training data only |
| Test set   | The same test rows for every model, never used for fitting or tuning            |

### Model runs

| Run   | Model                    | Imbalance handling        |
| ----- | ------------------------ | ------------------------- |
| **1** | Logistic Regression      | None (default)            |
| **2** | Logistic Regression      | `class_weight='balanced'` |
| **3** | Linear SVM (`LinearSVC`) | None (default)            |
| **4** | Linear SVM (`LinearSVC`) | `class_weight='balanced'` |

## Objectives

1. **Understand the data.** Describe the dataset and its fraud/legitimate class distribution.
2. **Prepare it safely.** Use a reproducible, leakage-free train/test workflow.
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

TBA

## Web demo

- **See the results:** the comparison table and confusion matrices for all four runs.
- **Try a sample:** run the model on 20 saved test rows, including some fraud.
- **Upload a CSV** with the dataset's columns (`Time`, `V1`–`V28`, `Amount`) and see each row marked legitimate or fraud.

| Part     | Built with                     | Job                                                           |
| -------- | ------------------------------ | ------------------------------------------------------------- |
| Frontend | HTML, CSS, JavaScript          | The page: results, sample button, upload, predictions table   |
| Backend  | Python, FastAPI, Uvicorn       | Loads the saved pipeline, checks uploads, returns predictions |
| Model    | `models/final_pipeline.joblib` | The final scikit-learn pipeline from the notebook             |

| Route               | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `GET /api/health`   | Server status and model name                       |
| `GET /api/results`  | The saved comparison results                       |
| `GET /api/sample`   | Predictions for the saved sample rows              |
| `POST /api/predict` | Predictions for an uploaded CSV (up to 1,000 rows) |

The backend also serves the frontend, so the whole demo runs from one address. It is an educational prototype: it never asks for card numbers, names or other real card details, and it does not retrain the model.

LINK: TBA

## Data

| File                        | Description                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `data/raw/creditcard.csv`   | The dataset from [Kaggle](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud). **NOTE: Not in the repository.** |
| `data/split/test_index.csv` | Row IDs of the test set, so everyone can confirm they use the same rows                                              |

To get the data: open the Kaggle page, sign in, download the archive, extract `creditcard.csv` and put it in `data/raw/`.

## Tools

- **Python 3** and **Google Colab** or **Jupyter**: coding environment
- **Pandas** and **NumPy**: loading and preparing data
- **Matplotlib** and **Seaborn**: charts and confusion matrices
- **scikit-learn**: pipelines, splitting, models and metrics
- **Joblib**: saving the final pipeline
- **FastAPI** and **Uvicorn**: Backend
- **HTML, CSS and JavaScript**: Frontend

## Getting started

```bash
pip install -r requirements.txt
```

Run the web demo, then open http://localhost:8000:

```bash
uvicorn backend.main:app --reload
```

TBA

## Results

TBA

## Limitations

- The data covers only two days in September 2013, from European cardholders.
- `V1`–`V28` are anonymised PCA components, so we cannot explain what they mean.
- Fraud patterns change over time and across regions, so results here do not prove real-world performance.
- This is a prototype for project studies, not a banking system, and must not be used for real payment decisions.
- The demo runs a saved model on rows in the dataset's format; it cannot score real card transactions.

## Project structure

TBA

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
