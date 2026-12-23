# Model evaluation

Exact duplicate rows were removed first, leaving 283,726 transactions.
The stratified split has 170,235 training rows, 56,745 validation rows and 56,746 held-out test rows.
The test partition uses `random_state=42`; the validation split uses `random_state=43`. Scaling is fitted inside each pipeline using fitting rows only.

Candidates are selected by highest validation F1 at the default 0.5 threshold. The selected model is `logistic_regression` and is then refitted on the combined training and validation rows. Final test results below are held out from selection.

## Validation F1 used for model selection

| Model | Validation F1 |
| --- | ---: |
| Logistic Regression | 0.7531 **(selected)** |
| Logistic Regression (`balanced`) | 0.1094 |
| Linear SVM | 0.6968 |
| Linear SVM (`balanced`) | 0.1378 |

## Logistic Regression threshold trade-offs

These operating points are measured on validation data. The project keeps the default 0.5 threshold because no review-capacity or missed-fraud cost target has been specified.

| Threshold | Precision | Recall | F1 | Fraud caught | False alarms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0.05 | 0.7300 | 0.7766 | 0.7526 | 73 / 94 | 27 |
| 0.10 | 0.7802 | 0.7553 | 0.7676 | 71 / 94 | 20 |
| 0.20 | 0.8193 | 0.7234 | 0.7684 | 68 / 94 | 15 |
| 0.30 | 0.8667 | 0.6915 | 0.7692 | 65 / 94 | 10 |
| 0.50 | 0.8971 | 0.6489 | 0.7531 | 61 / 94 | 7 |
| 0.70 | 0.9062 | 0.6170 | 0.7342 | 58 / 94 | 6 |
| 0.90 | 0.8966 | 0.5532 | 0.6842 | 52 / 94 | 6 |

![Validation precision-recall curve for unweighted Logistic Regression](../figures/generated/validation_precision_recall.png)

## Held-out test results

| Model | Precision | Recall | F1 | Average precision |
| --- | ---: | ---: | ---: | ---: |
| Logistic Regression | 0.8462 | 0.5789 | 0.6875 | 0.6920 |
| Logistic Regression (`balanced`) | 0.0564 | 0.8737 | 0.1059 | 0.6719 |
| Linear SVM | 0.8689 | 0.5579 | 0.6795 | 0.7150 |
| Linear SVM (`balanced`) | 0.0706 | 0.8737 | 0.1307 | 0.6482 |

## Confusion matrices

Rows are actual classes `[legitimate, fraud]`; columns are predicted classes.

| Model | Confusion matrix |
| --- | --- |
| Logistic Regression | `[[56641,10],[40,55]]` |
| Logistic Regression (`balanced`) | `[[55262,1389],[12,83]]` |
| Linear SVM | `[[56643,8],[42,53]]` |
| Linear SVM (`balanced`) | `[[55559,1092],[12,83]]` |

## Conclusion

The model choice was made using validation F1, not test performance. On the held-out test set, the selected model caught 55 of 95 fraud cases with 10 false alarms. Linear SVM has the highest test average precision (0.7150). The balanced models catch up to 83 fraud cases and generate at least 1,092 false alarms. The preferred operating point depends on the cost of missed fraud versus manual review.

The demo pipeline is fitted on the combined training and validation partitions and excludes every test row. Its labeled demo rows come from the held-out test partition. The demo subset intentionally contains five fraud examples and is not representative of the real class rate.
