from __future__ import annotations

import json

import joblib
import pandas as pd
from catboost import CatBoostClassifier
from sklearn.metrics import classification_report, roc_auc_score

from app.core.config import settings
from app.features.build_training_dataset import build_return_dataset

TARGET = "target_return_30d"
META_DROPS = {
    "client_id", "snapshot_date", "full_name", "phone", "birth_date",
    "first_visit_at", "last_visit_at", TARGET,
}
PREFERRED_CATEGORICAL = [
    "favorite_master_id",
    "favorite_service_id",
    "favorite_service_category",
    "last_service_id",
    "last_service_category",
    "last_master_id",
    "dominant_category",
]


def train_model() -> dict:
    df = build_return_dataset()
    if df.empty:
        raise RuntimeError("Training dataset is empty. Need more completed appointments in DB.")

    df = df.sort_values("snapshot_date").reset_index(drop=True)
    cutoff_idx = max(1, int(len(df) * 0.8))
    train_df = df.iloc[:cutoff_idx].copy()
    valid_df = df.iloc[cutoff_idx:].copy()
    if valid_df.empty:
        valid_df = train_df.copy()

    present_cat_cols = [c for c in PREFERRED_CATEGORICAL if c in df.columns]
    numeric_feature_cols = [
        c for c in df.columns
        if c not in META_DROPS
        and c not in present_cat_cols
        and pd.api.types.is_numeric_dtype(df[c])
    ]
    feature_cols = numeric_feature_cols + present_cat_cols
    cat_cols = present_cat_cols[:]

    if not feature_cols:
        raise RuntimeError("No usable feature columns found for return model.")

    X_train = train_df[feature_cols].copy()
    y_train = train_df[TARGET].astype(int)
    X_valid = valid_df[feature_cols].copy()
    y_valid = valid_df[TARGET].astype(int)

    for col in cat_cols:
        X_train[col] = X_train[col].fillna("__MISSING__").astype(str)
        X_valid[col] = X_valid[col].fillna("__MISSING__").astype(str)

    cat_feature_indices = [feature_cols.index(col) for col in cat_cols]

    model = CatBoostClassifier(
        iterations=400,
        depth=6,
        learning_rate=0.05,
        loss_function="Logloss",
        eval_metric="AUC",
        verbose=50,
        random_seed=42,
    )
    model.fit(
        X_train,
        y_train,
        cat_features=cat_feature_indices,
        eval_set=(X_valid, y_valid),
        use_best_model=True,
    )

    preds = model.predict_proba(X_valid)[:, 1]
    auc = roc_auc_score(y_valid, preds) if y_valid.nunique() > 1 else None
    report = classification_report(y_valid, (preds >= 0.5).astype(int), output_dict=True)

    model_dir = settings.model_dir_path
    model_path = model_dir / "return_30d_model.cbm"
    meta_path = model_dir / "return_30d_model_meta.joblib"
    report_path = model_dir / "return_30d_model_report.json"

    model.save_model(str(model_path))
    joblib.dump({"feature_cols": feature_cols, "cat_cols": cat_cols}, meta_path)
    report_payload = {"auc": auc, "classification_report": report}
    report_path.write_text(json.dumps(report_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    report_payload["model_path"] = str(model_path)
    return report_payload


if __name__ == "__main__":
    payload = train_model()
    print(f"Saved model to {payload.get('model_path')}")
    print(json.dumps(payload, ensure_ascii=False, indent=2))
