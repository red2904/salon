from __future__ import annotations

import json
import math
import uuid
from datetime import date, datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from sqlalchemy import text

from app.core.config import settings
from app.core.db import engine
from app.features.build_client_features import build_client_features
from app.recommenders.master_service_selector import choose_next_best_master_service
from app.recommenders.offer_policy import build_message_preview, choose_offer


def compute_churn_score(row: pd.Series) -> float:
    recency = float(row.get("recency_days") or 9999)
    avg_gap = float(row.get("avg_gap_days") or 30.0)
    ratio = recency / max(avg_gap, 1.0)
    score = 1 / (1 + np.exp(-(ratio - 1.4) * 2.5))
    return float(round(score, 6))


def ensure_predictions_table() -> None:
    sql = Path(__file__).resolve().parents[1] / "sql" / "create_ml_predictions_v4.sql"
    with engine.begin() as conn:
        conn.execute(text(sql.read_text(encoding="utf-8")))


def load_model() -> tuple[CatBoostClassifier, dict]:
    model = CatBoostClassifier()
    model_path = settings.model_dir_path / "return_30d_model.cbm"
    meta_path = settings.model_dir_path / "return_30d_model_meta.joblib"
    if not model_path.exists() or not meta_path.exists():
        raise FileNotFoundError("Model artifacts not found. Run python -m app.models.train_return_30d first.")
    model.load_model(str(model_path))
    meta = joblib.load(meta_path)
    return model, meta


def _json_safe(value):
    if value is None:
        return None
    if isinstance(value, (str, int, bool)):
        return value
    if isinstance(value, float):
        return None if math.isnan(value) else value
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, (datetime, date, pd.Timestamp)):
        return value.isoformat()
    try:
        if pd.isna(value):
            return None
    except Exception:
        pass
    return str(value)


def score_clients() -> pd.DataFrame:
    features = build_client_features()
    if features.empty:
        return features

    model, meta = load_model()
    feature_cols = meta["feature_cols"]
    cat_cols = meta["cat_cols"]

    X = features[feature_cols].copy()
    for col in cat_cols:
        if col in X.columns:
            X[col] = X[col].astype(str)

    features["return_30d_score"] = model.predict_proba(X)[:, 1]
    features["churn_score"] = features.apply(compute_churn_score, axis=1)
    features["churn_score"] = features["churn_score"].fillna(1 - features["return_30d_score"].fillna(0.5))

    recommendation_rows = []
    for _, row in features.iterrows():
        master_service = choose_next_best_master_service(row.to_dict(), days_ahead=14)
        offer = choose_offer({
            **row.to_dict(),
            **master_service,
            "return_30d_score": row["return_30d_score"],
            "churn_score": row["churn_score"],
        })
        message_preview = build_message_preview({
            **row.to_dict(),
            **master_service,
            **offer,
        })
        overall_confidence = round(
            0.45 * float(row["return_30d_score"]) +
            0.30 * float(offer.get("offer_model_score") or 0.5) +
            0.25 * float(master_service.get("pair_model_score") or master_service.get("master_service_confidence") or 0.5),
            6,
        )
        recommendation_rows.append({
            **master_service,
            **offer,
            "message_preview": message_preview,
            "overall_confidence": overall_confidence,
            "recommendation_mode": "model_based" if offer.get("offer_model_score") is not None and master_service.get("pair_model_score") is not None else "hybrid_fallback",
        })

    rec_df = pd.DataFrame(recommendation_rows)
    result = pd.concat([features.reset_index(drop=True), rec_df.reset_index(drop=True)], axis=1)
    return result


def write_predictions(df: pd.DataFrame) -> None:
    if df.empty:
        return
    ensure_predictions_table()

    records = []
    for _, row in df.iterrows():
        payload = {k: _json_safe(v) for k, v in row.to_dict().items()}
        records.append({
            "client_id": str(row["client_id"]) if pd.notna(row["client_id"]) else None,
            "snapshot_date": row["snapshot_date"],
            "churn_score": float(row["churn_score"]) if pd.notna(row["churn_score"]) else 0.5,
            "return_30d_score": float(row["return_30d_score"]) if pd.notna(row["return_30d_score"]) else 0.5,
            "favorite_master_id": str(row.get("favorite_master_id")) if pd.notna(row.get("favorite_master_id")) else None,
            "favorite_service_id": str(row.get("favorite_service_id")) if pd.notna(row.get("favorite_service_id")) else None,
            "recommended_segment": row.get("segment"),
            "recommended_offer_type": row.get("offer_type"),
            "recommended_benefit": row.get("benefit"),
            "offer_title": row.get("offer_title"),
            "offer_reason": row.get("offer_reason"),
            "why_now": row.get("why_now"),
            "priority": row.get("priority"),
            "next_best_master_id": str(row.get("next_best_master_id")) if pd.notna(row.get("next_best_master_id")) else None,
            "next_best_service_id": str(row.get("next_best_service_id")) if pd.notna(row.get("next_best_service_id")) else None,
            "next_best_master_name": row.get("next_best_master_name"),
            "next_best_service_name": row.get("next_best_service_name"),
            "master_service_confidence": float(row.get("master_service_confidence")) if pd.notna(row.get("master_service_confidence")) else None,
            "master_service_reason": row.get("master_service_reason"),
            "offer_model_score": float(row.get("offer_model_score")) if pd.notna(row.get("offer_model_score")) else None,
            "pair_model_score": float(row.get("pair_model_score")) if pd.notna(row.get("pair_model_score")) else None,
            "overall_confidence": float(row.get("overall_confidence")) if pd.notna(row.get("overall_confidence")) else None,
            "recommendation_mode": row.get("recommendation_mode") or "hybrid_fallback",
            "best_contact_hour": int(row.get("best_contact_hour") or 12),
            "message_preview": row.get("message_preview"),
            "raw_payload": json.dumps(payload, ensure_ascii=False),
        })

    upsert_sql = text("""
    INSERT INTO ml_predictions (
        client_id, snapshot_date, churn_score, return_30d_score, favorite_master_id,
        favorite_service_id, recommended_segment, recommended_offer_type,
        recommended_benefit, offer_title, offer_reason, why_now, priority,
        next_best_master_id, next_best_service_id,
        next_best_master_name, next_best_service_name,
        master_service_confidence, master_service_reason,
        offer_model_score, pair_model_score, overall_confidence, recommendation_mode,
        best_contact_hour, message_preview, raw_payload
    ) VALUES (
        :client_id, :snapshot_date, :churn_score, :return_30d_score, :favorite_master_id,
        :favorite_service_id, :recommended_segment, :recommended_offer_type,
        :recommended_benefit, :offer_title, :offer_reason, :why_now, :priority,
        :next_best_master_id, :next_best_service_id,
        :next_best_master_name, :next_best_service_name,
        :master_service_confidence, :master_service_reason,
        :offer_model_score, :pair_model_score, :overall_confidence, :recommendation_mode,
        :best_contact_hour, :message_preview, CAST(:raw_payload AS JSONB)
    )
    ON CONFLICT (client_id, snapshot_date)
    DO UPDATE SET
        churn_score = EXCLUDED.churn_score,
        return_30d_score = EXCLUDED.return_30d_score,
        favorite_master_id = EXCLUDED.favorite_master_id,
        favorite_service_id = EXCLUDED.favorite_service_id,
        recommended_segment = EXCLUDED.recommended_segment,
        recommended_offer_type = EXCLUDED.recommended_offer_type,
        recommended_benefit = EXCLUDED.recommended_benefit,
        offer_title = EXCLUDED.offer_title,
        offer_reason = EXCLUDED.offer_reason,
        why_now = EXCLUDED.why_now,
        priority = EXCLUDED.priority,
        next_best_master_id = EXCLUDED.next_best_master_id,
        next_best_service_id = EXCLUDED.next_best_service_id,
        next_best_master_name = EXCLUDED.next_best_master_name,
        next_best_service_name = EXCLUDED.next_best_service_name,
        master_service_confidence = EXCLUDED.master_service_confidence,
        master_service_reason = EXCLUDED.master_service_reason,
        offer_model_score = EXCLUDED.offer_model_score,
        pair_model_score = EXCLUDED.pair_model_score,
        overall_confidence = EXCLUDED.overall_confidence,
        recommendation_mode = EXCLUDED.recommendation_mode,
        best_contact_hour = EXCLUDED.best_contact_hour,
        message_preview = EXCLUDED.message_preview,
        raw_payload = EXCLUDED.raw_payload,
        updated_at = NOW()
    """)

    with engine.begin() as conn:
        conn.execute(upsert_sql, records)


def main() -> None:
    df = score_clients()
    write_predictions(df)
    print(df[[
        "client_id",
        "next_best_master_name",
        "next_best_service_name",
        "master_service_confidence",
        "segment",
        "offer_title",
        "why_now",
        "message_preview",
    ]].head(20).to_string(index=False))


if __name__ == "__main__":
    main()
