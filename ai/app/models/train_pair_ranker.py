from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
from catboost import CatBoostClassifier
from sklearn.metrics import average_precision_score, classification_report, roc_auc_score
from sklearn.model_selection import train_test_split

from app.core.config import settings
from app.features.build_recommendation_datasets import RecommendationDatasetConfig, build_pair_ranking_dataset


FEATURE_COLS = [
    "visit_count",
    "recency_days",
    "avg_gap_days",
    "recency_to_avg_gap",
    "visits_90d",
    "visits_180d",
    "spend_180d",
    "avg_check",
    "favorite_master_id",
    "favorite_master_score",
    "favorite_service_id",
    "favorite_service_score",
    "favorite_service_category",
    "last_service_id",
    "last_service_category",
    "last_master_id",
    "dominant_category",
    "birthday_in_days",
    "candidate_master_id",
    "candidate_service_id",
    "candidate_service_category",
    "candidate_price",
    "candidate_pair_count",
    "candidate_master_count",
    "candidate_service_count",
    "candidate_is_favorite_master",
    "candidate_is_favorite_service",
    "candidate_is_last_master",
    "candidate_is_last_service",
    "candidate_category_matches_favorite",
    "candidate_category_matches_last",
    "candidate_category_matches_dominant",
    "candidate_price_to_avg_check",
]

CAT_COLS = [
    "favorite_master_id",
    "favorite_service_id",
    "favorite_service_category",
    "last_service_id",
    "last_service_category",
    "last_master_id",
    "dominant_category",
    "candidate_master_id",
    "candidate_service_id",
    "candidate_service_category",
]


def train_pair_ranker() -> dict:
    df = build_pair_ranking_dataset(RecommendationDatasetConfig())
    if df.empty:
        raise RuntimeError("Pair ranking dataset is empty. Need more completed appointments history.")

    X = df[FEATURE_COLS].copy()
    for col in CAT_COLS:
        X[col] = X[col].astype(str)
    y = df["target_pair"].astype(int)

    stratify = y if y.nunique() > 1 and y.value_counts().min() >= 2 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2 if len(df) >= 50 else 0.25,
        random_state=42,
        stratify=stratify,
    )

    model = CatBoostClassifier(
        loss_function="Logloss",
        iterations=400,
        depth=7,
        learning_rate=0.05,
        eval_metric="AUC",
        verbose=False,
        random_seed=42,
        auto_class_weights="Balanced",
    )
    model.fit(X_train, y_train, cat_features=[X.columns.get_loc(c) for c in CAT_COLS])

    preds = model.predict(X_test).reshape(-1).astype(int)
    probabilities = model.predict_proba(X_test)[:, 1]
    auc = roc_auc_score(y_test, probabilities) if y_test.nunique() > 1 else 0.5
    ap = average_precision_score(y_test, probabilities) if y_test.nunique() > 1 else float(y_test.mean())
    report = classification_report(y_test, preds, output_dict=True, zero_division=0)

    model_path = settings.model_dir_path / "master_service_ranker_model.cbm"
    meta_path = settings.model_dir_path / "master_service_ranker_model_meta.joblib"
    report_path = settings.model_dir_path / "master_service_ranker_model_report.json"

    model.save_model(str(model_path))
    joblib.dump(
        {
            "feature_cols": FEATURE_COLS,
            "cat_cols": CAT_COLS,
            "target_name": "target_pair",
        },
        meta_path,
    )

    payload = {
        "rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "roc_auc": float(auc),
        "average_precision": float(ap),
        "classification_report": report,
        "positive_rate": float(y.mean()),
    }
    report_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    result = train_pair_ranker()
    print(json.dumps(result, ensure_ascii=False, indent=2))
