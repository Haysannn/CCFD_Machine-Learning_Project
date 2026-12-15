"""Reproducible comparison of the four required model runs."""

from backend.src.evaluation import evaluate_model
from backend.src.model_training import (
    build_linear_svm_pipeline,
    build_logistic_regression_pipeline,
)
from backend.src.preprocessing import (
    load_dataset,
    remove_exact_duplicates,
    split_features_target,
    split_train_test,
)


def run_required_experiments(dataset_dir: str):
    """Train and evaluate all four project models on one fixed test set."""
    data = remove_exact_duplicates(load_dataset(dataset_dir))
    features, target = split_features_target(data)
    X_train, X_test, y_train, y_test = split_train_test(features, target)

    models = {
        "logistic_regression": build_logistic_regression_pipeline(),
        "logistic_regression_balanced": build_logistic_regression_pipeline(
            class_weight="balanced"
        ),
        "linear_svm": build_linear_svm_pipeline(),
        "linear_svm_balanced": build_linear_svm_pipeline(class_weight="balanced"),
    }

    results = {}
    for name, model in models.items():
        model.fit(X_train, y_train)
        results[name] = evaluate_model(model, X_test, y_test)
    return results
