# Figure overview

The exploratory notebook saves its figures to `docs/figures/generated/` when
run from a checkout that has `backend/data/raw/creditcard.csv` in place. The
charts below were generated from the downloaded dataset after deduplication.

| File | Shows | Reading note |
| --- | --- | --- |
| `class_balance.png` | Transaction counts and percentages for legitimate and fraud classes | The percentage panel makes the class imbalance visible. |
| `amount_and_time_by_class.png` | Amount and transaction-time distributions by class | Amount uses a `log(1 + Amount)` axis; time is hours from the first transaction. Curves are normalized within each class. |
| `class_feature_correlations.png` | Twelve features with the largest absolute Pearson correlation to `Class` | The anonymized `V1` to `V28` components are not directly interpretable; correlation is descriptive, not causal. |
| `validation_precision_recall.png` | Validation precision-recall curve for unweighted Logistic Regression | Red markers show the thresholds listed in the evaluation report. |

## Class balance

![Counts and percentages of legitimate and fraudulent transactions](generated/class_balance.png)

## Amount and time distributions

![Transaction amount and time distributions by class](generated/amount_and_time_by_class.png)

## Feature correlations

![Features with largest absolute correlation to the target](generated/class_feature_correlations.png)

## Validation precision-recall curve

![Validation precision-recall curve and threshold examples](generated/validation_precision_recall.png)

See [`notebooks/exploratory_data_analysis.ipynb`](../../notebooks/exploratory_data_analysis.ipynb)
for the code and dataset checks behind these figures.
