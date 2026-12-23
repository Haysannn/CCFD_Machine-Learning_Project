import pandas as pd

from backend.models.train_final_model import make_demo_samples
from backend.src.preprocessing import remove_exact_duplicates, split_train_validation_test


def test_remove_exact_duplicates_resets_index():
    data = pd.DataFrame({"value": [1, 2, 2], "Class": [0, 1, 1]}, index=[10, 20, 21])

    result = remove_exact_duplicates(data)

    assert result.to_dict(orient="records") == [
        {"value": 1, "Class": 0},
        {"value": 2, "Class": 1},
    ]
    assert result.index.tolist() == [0, 1]


def test_train_validation_test_split_is_reproducible_and_disjoint():
    features = pd.DataFrame({"value": range(100)})
    target = pd.Series([0] * 70 + [1] * 30)

    first = split_train_validation_test(features, target)
    second = split_train_validation_test(features, target)
    X_train, X_validation, X_train_validation, X_test = first[:4]

    assert [len(part) for part in (X_train, X_validation, X_test)] == [60, 20, 20]
    assert set(X_train.index).isdisjoint(X_validation.index)
    assert set(X_train.index).isdisjoint(X_test.index)
    assert set(X_validation.index).isdisjoint(X_test.index)
    assert set(X_train_validation.index) == set(X_train.index) | set(X_validation.index)
    assert [part.index.tolist() for part in first[:4]] == [
        part.index.tolist() for part in second[:4]
    ]

    y_train, y_validation, _, y_test = first[4:]
    assert [int(part.sum()) for part in (y_train, y_validation, y_test)] == [18, 6, 6]


def test_demo_samples_are_selected_from_test_partition():
    X_test = pd.DataFrame({"Time": range(100, 120)})
    y_test = pd.Series([0] * 15 + [1] * 5)

    samples = make_demo_samples(X_test, y_test)

    assert len(samples) == 20
    assert samples["Class"].value_counts().to_dict() == {0: 15, 1: 5}
    assert set(samples["Time"]).issubset(X_test["Time"])
