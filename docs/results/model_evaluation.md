# Model evaluation

All four models use the same cleaned dataset, stratified 80/20 split, and
training-only standardization. Exact duplicate rows were removed first,
leaving 283,726 transactions.

| Model | Precision | Recall | F1 | Average precision |
| --- | ---: | ---: | ---: | ---: |
| Logistic Regression | 0.8462 | 0.5789 | 0.6875 | 0.6920 |
| Logistic Regression (`balanced`) | 0.0564 | **0.8737** | 0.1059 | 0.6719 |
| Linear SVM | **0.8689** | 0.5579 | 0.6795 | **0.7150** |
| Linear SVM (`balanced`) | 0.0706 | **0.8737** | **0.1307** | 0.6482 |

## Conclusion

The unweighted Logistic Regression is the best overall choice for this
prototype because it has the highest F1-score and maintains substantially
better precision than the class-weighted models. The unweighted Linear SVM
has the best average precision and precision, while the balanced models catch
more fraud at the cost of many false alarms. The choice would depend on the
operational cost of missed fraud versus manual alert review.

## Confusion matrices

Rows are actual classes `[legitimate, fraud]`; columns are predicted classes.

| Model | Confusion matrix |
| --- | --- |
| Logistic Regression | `[[56641, 10], [40, 55]]` |
| Logistic Regression (`balanced`) | `[[55262, 1389], [12, 83]]` |
| Linear SVM | `[[56643, 8], [42, 53]]` |
| Linear SVM (`balanced`) | `[[55559, 1092], [12, 83]]` |
