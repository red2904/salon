from __future__ import annotations

from functools import lru_cache
from typing import Any, Dict, List

import joblib
import pandas as pd
from catboost import CatBoostClassifier
from sqlalchemy import text

from app.core.config import settings
from app.core.db import engine


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except Exception:
        return default


def _to_int(value: Any, default: int = 0) -> int:
    try:
        if value is None:
            return default
        return int(value)
    except Exception:
        return default


@lru_cache(maxsize=1)
def _load_pair_ranker() -> tuple[CatBoostClassifier, dict] | tuple[None, None]:
    model_path = settings.model_dir_path / "master_service_ranker_model.cbm"
    meta_path = settings.model_dir_path / "master_service_ranker_model_meta.joblib"
    if not model_path.exists() or not meta_path.exists():
        return None, None
    model = CatBoostClassifier()
    model.load_model(str(model_path))
    meta = joblib.load(meta_path)
    return model, meta


def _available_pairs(days_ahead: int = 14) -> List[dict[str, Any]]:
    sql = text(
        """
        WITH completed_pairs AS (
            SELECT master_id, service_id, COUNT(*) AS pair_count
            FROM appointments
            WHERE status = 'COMPLETED'
            GROUP BY master_id, service_id
        ),
        completed_masters AS (
            SELECT master_id, COUNT(*) AS master_count
            FROM appointments
            WHERE status = 'COMPLETED'
            GROUP BY master_id
        ),
        completed_services AS (
            SELECT service_id, COUNT(*) AS service_count
            FROM appointments
            WHERE status = 'COMPLETED'
            GROUP BY service_id
        )
        SELECT
            ma.master_id,
            ms.service_id,
            COUNT(*) AS slots_count,
            MIN(ma.available_date) AS nearest_date,
            m.name AS master_name,
            s.name AS service_name,
            s.category,
            s.price,
            COALESCE(cp.pair_count, 0) AS pair_count,
            COALESCE(cm.master_count, 0) AS master_count,
            COALESCE(cs.service_count, 0) AS service_count
        FROM master_availability ma
        JOIN master_services ms ON ms.master_id = ma.master_id
        JOIN masters m ON m.id = ma.master_id
        JOIN services s ON s.id = ms.service_id
        LEFT JOIN completed_pairs cp ON cp.master_id = ma.master_id AND cp.service_id = ms.service_id
        LEFT JOIN completed_masters cm ON cm.master_id = ma.master_id
        LEFT JOIN completed_services cs ON cs.service_id = ms.service_id
        WHERE ma.is_booked = false
          AND ma.available_date >= CURRENT_DATE
          AND ma.available_date <= CURRENT_DATE + (:days_ahead || ' days')::interval
          AND m.is_active = true
          AND s.is_active = true
        GROUP BY ma.master_id, ms.service_id, m.name, s.name, s.category, s.price, cp.pair_count, cm.master_count, cs.service_count
        ORDER BY COUNT(*) DESC, MIN(ma.available_date) ASC
        """
    )
    with engine.connect() as conn:
        rows = conn.execute(sql, {"days_ahead": days_ahead}).mappings().all()
    return [dict(r) for r in rows]


def _pair_feature_row(base_row: Dict[str, Any], pair: Dict[str, Any]) -> dict[str, Any]:
    candidate_master_id = str(pair.get("master_id")) if pair.get("master_id") else None
    candidate_service_id = str(pair.get("service_id")) if pair.get("service_id") else None
    favorite_master_id = str(base_row.get("favorite_master_id")) if base_row.get("favorite_master_id") else None
    favorite_service_id = str(base_row.get("favorite_service_id")) if base_row.get("favorite_service_id") else None
    last_master_id = str(base_row.get("last_master_id")) if base_row.get("last_master_id") else None
    last_service_id = str(base_row.get("last_service_id")) if base_row.get("last_service_id") else None

    candidate_category = pair.get("category")
    avg_check = _to_float(base_row.get("avg_check"), 0.0)
    candidate_price = _to_float(pair.get("price"), 0.0)

    return {
        **base_row,
        "candidate_master_id": candidate_master_id,
        "candidate_service_id": candidate_service_id,
        "candidate_service_category": candidate_category,
        "candidate_service_name": pair.get("service_name"),
        "candidate_master_name": pair.get("master_name"),
        "candidate_price": candidate_price,
        "candidate_pair_count": _to_int(pair.get("pair_count"), 0),
        "candidate_master_count": _to_int(pair.get("master_count"), 0),
        "candidate_service_count": _to_int(pair.get("service_count"), 0),
        "candidate_is_favorite_master": int(candidate_master_id == favorite_master_id) if candidate_master_id and favorite_master_id else 0,
        "candidate_is_favorite_service": int(candidate_service_id == favorite_service_id) if candidate_service_id and favorite_service_id else 0,
        "candidate_is_last_master": int(candidate_master_id == last_master_id) if candidate_master_id and last_master_id else 0,
        "candidate_is_last_service": int(candidate_service_id == last_service_id) if candidate_service_id and last_service_id else 0,
        "candidate_category_matches_favorite": int(bool(candidate_category and base_row.get("favorite_service_category") and candidate_category == base_row.get("favorite_service_category"))),
        "candidate_category_matches_last": int(bool(candidate_category and base_row.get("last_service_category") and candidate_category == base_row.get("last_service_category"))),
        "candidate_category_matches_dominant": int(bool(candidate_category and base_row.get("dominant_category") and candidate_category == base_row.get("dominant_category"))),
        "candidate_price_to_avg_check": round(candidate_price / max(avg_check, 1.0), 4),
    }


def _score_candidates_model(base_row: Dict[str, Any], pairs: List[dict[str, Any]]) -> List[dict[str, Any]]:
    model, meta = _load_pair_ranker()
    if model is None or meta is None or not pairs:
        return []

    feature_rows = [_pair_feature_row(base_row, pair) for pair in pairs]
    df = pd.DataFrame(feature_rows)
    X = df[meta["feature_cols"]].copy()
    for col in meta.get("cat_cols", []):
        if col in X.columns:
            X[col] = X[col].astype(str)

    proba = model.predict_proba(X)[:, 1]
    results = []
    for pair, score in zip(pairs, proba):
        results.append({
            **pair,
            "pair_model_score": round(float(score), 6),
        })
    return sorted(
        results,
        key=lambda x: (
            x["pair_model_score"],
            _to_int(x.get("slots_count"), 0),
            -_to_int(x.get("pair_count"), 0),
        ),
        reverse=True,
    )


def _heuristic_reason(row: Dict[str, Any], pair: Dict[str, Any]) -> str:
    reasons: list[str] = []
    if pair.get("service_id") and str(pair.get("service_id")) == str(row.get("favorite_service_id")):
        reasons.append("модель выбрала любимую услугу")
    if pair.get("master_id") and str(pair.get("master_id")) == str(row.get("favorite_master_id")):
        reasons.append("модель выбрала любимого мастера")
    if pair.get("category") and row.get("dominant_category") and pair.get("category") == row.get("dominant_category"):
        reasons.append("совпадает привычная категория")
    if _to_int(pair.get("slots_count"), 0) > 0:
        reasons.append(f"есть {_to_int(pair.get('slots_count'), 0)} свободн. слот(а)")
    return "; ".join(reasons[:3]) if reasons else "лучшая доступная пара по модели"


def _legacy_choose_next_best_master_service(row: Dict[str, Any], days_ahead: int = 14) -> Dict[str, Any]:
    pairs = _available_pairs(days_ahead=days_ahead)
    if not pairs:
        return {
            "next_best_master_id": None,
            "next_best_master_name": None,
            "next_best_service_id": None,
            "next_best_service_name": None,
            "master_service_confidence": 0.0,
            "master_service_reason": "no_available_pairs",
            "pair_model_score": None,
            "service_master_alternatives": [],
        }

    favorite_master_id = str(row.get("favorite_master_id")) if row.get("favorite_master_id") else None
    favorite_service_id = str(row.get("favorite_service_id")) if row.get("favorite_service_id") else None
    last_master_id = str(row.get("last_master_id")) if row.get("last_master_id") else None
    last_service_id = str(row.get("last_service_id")) if row.get("last_service_id") else None

    def score(pair: dict[str, Any]) -> tuple[float, int, int]:
        s = 0.2
        if favorite_master_id and str(pair.get("master_id")) == favorite_master_id:
            s += 0.35
        if favorite_service_id and str(pair.get("service_id")) == favorite_service_id:
            s += 0.35
        if last_master_id and str(pair.get("master_id")) == last_master_id:
            s += 0.2
        if last_service_id and str(pair.get("service_id")) == last_service_id:
            s += 0.2
        if row.get("dominant_category") and pair.get("category") == row.get("dominant_category"):
            s += 0.1
        return s, _to_int(pair.get("slots_count"), 0), -_to_int(pair.get("pair_count"), 0)

    top = sorted(pairs, key=score, reverse=True)[0]
    confidence = min(0.92, score(top)[0])
    return {
        "next_best_master_id": str(top.get("master_id")) if top.get("master_id") else None,
        "next_best_master_name": top.get("master_name"),
        "next_best_service_id": str(top.get("service_id")) if top.get("service_id") else None,
        "next_best_service_name": top.get("service_name"),
        "master_service_confidence": round(float(confidence), 4),
        "master_service_reason": _heuristic_reason(row, top),
        "pair_model_score": None,
        "service_master_alternatives": [
            {
                "master_id": str(p.get("master_id")) if p.get("master_id") else None,
                "master_name": p.get("master_name"),
                "service_id": str(p.get("service_id")) if p.get("service_id") else None,
                "service_name": p.get("service_name"),
                "score": round(float(score(p)[0]), 4),
            }
            for p in sorted(pairs, key=score, reverse=True)[:3]
        ],
    }


def choose_next_best_master_service(row: Dict[str, Any], days_ahead: int = 14) -> Dict[str, Any]:
    pairs = _available_pairs(days_ahead=days_ahead)
    if not pairs:
        return {
            "next_best_master_id": None,
            "next_best_master_name": None,
            "next_best_service_id": None,
            "next_best_service_name": None,
            "master_service_confidence": 0.0,
            "master_service_reason": "no_available_pairs",
            "pair_model_score": None,
            "service_master_alternatives": [],
        }

    scored = _score_candidates_model(row, pairs)
    if not scored:
        return _legacy_choose_next_best_master_service(row, days_ahead=days_ahead)

    top = scored[0]
    alt = [
        {
            "master_id": str(p.get("master_id")) if p.get("master_id") else None,
            "master_name": p.get("master_name"),
            "service_id": str(p.get("service_id")) if p.get("service_id") else None,
            "service_name": p.get("service_name"),
            "score": round(float(p.get("pair_model_score") or 0.0), 6),
        }
        for p in scored[:3]
    ]
    return {
        "next_best_master_id": str(top.get("master_id")) if top.get("master_id") else None,
        "next_best_master_name": top.get("master_name"),
        "next_best_service_id": str(top.get("service_id")) if top.get("service_id") else None,
        "next_best_service_name": top.get("service_name"),
        "master_service_confidence": round(float(top.get("pair_model_score") or 0.0), 4),
        "master_service_reason": _heuristic_reason(row, top),
        "pair_model_score": round(float(top.get("pair_model_score") or 0.0), 6),
        "service_master_alternatives": alt,
    }
