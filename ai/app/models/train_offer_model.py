from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split

from app.core.config import settings
from app.features.build_recommendation_datasets import RecommendationDatasetConfig, build_offer_dataset


FEATURE_COLS = [
    "visit_count",
    "recency_days",
    "avg_gap_days",
    "median_gap_days",
    "std_gap_days",
    "last_gap_days",
    "recency_to_avg_gap",
    "visits_30d",
    "visits_90d",
    "visits_180d",
    "spend_90d",
    "spend_180d",
    "avg_check",
    "max_check",
    "favorite_master_id",
    "favorite_master_score",
    "favorite_service_id",
    "favorite_service_score",
    "favorite_service_category",
    "preferred_weekday",
    "last_service_id",
    "last_service_category",
    "last_master_id",
    "dominant_category",
    "days_since_favorite_service",
    "birthday_in_days",
]

CAT_COLS = [
    "favorite_master_id",
    "favorite_service_id",
    "favorite_service_category",
    "last_service_id",
    "last_service_category",
    "last_master_id",
    "dominant_category",
]


def train_offer_model() -> dict:
    df = build_offer_dataset(RecommendationDatasetConfig())
    if df.empty:
        raise RuntimeError("Offer dataset is empty. Need more completed appointments history.")

    df = df[df["offer_label"].notna()].copy()
    if df.empty or df["offer_label"].nunique() < 2:
        raise RuntimeError("Offer dataset does not contain enough target classes.")

    X = df[FEATURE_COLS].copy()
    for col in CAT_COLS:
        X[col] = X[col].astype(str)
    y = df["offer_label"].astype(str)

    stratify = y if y.nunique() > 1 and y.value_counts().min() >= 2 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2 if len(df) >= 25 else 0.25,
        random_state=42,
        stratify=stratify,
    )

    model = CatBoostClassifier(
        loss_function="MultiClass",
        iterations=350,
        depth=6,
        learning_rate=0.05,
        eval_metric="TotalF1",
        verbose=False,
        random_seed=42,
    )
    model.fit(X_train, y_train, cat_features=[X.columns.get_loc(c) for c in CAT_COLS])

    preds = model.predict(X_test).reshape(-1)
    probabilities = model.predict_proba(X_test)
    report = classification_report(y_test, preds, output_dict=True, zero_division=0)
    accuracy = accuracy_score(y_test, preds)

    model_path = settings.model_dir_path / "offer_recommender_model.cbm"
    meta_path = settings.model_dir_path / "offer_recommender_model_meta.joblib"
    report_path = settings.model_dir_path / "offer_recommender_model_report.json"

    model.save_model(str(model_path))
    joblib.dump(
        {
            "feature_cols": FEATURE_COLS,
            "cat_cols": CAT_COLS,
            "class_names": model.classes_.tolist() if hasattr(model.classes_, "tolist") else list(model.classes_),
        },
        meta_path,
    )

    payload = {
        "rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "accuracy": float(accuracy),
        "classes": sorted(y.unique().tolist()),
        "classification_report": report,
        "sample_probability_preview": probabilities[:5].tolist() if len(probabilities) else [],
    }
    report_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    result = train_offer_model()
    print(json.dumps(result, ensure_ascii=False, indent=2))
