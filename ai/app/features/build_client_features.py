from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np
import pandas as pd
from sqlalchemy import text

from app.core.db import engine


BASE_QUERY = """
WITH completed AS (
    SELECT
        a.id,
        a.client_user_id,
        a.master_id,
        a.service_id,
        a.appointment_date,
        a.created_at,
        s.price,
        s.category,
        s.name AS service_name,
        m.name AS master_name
    FROM appointments a
    JOIN services s ON s.id = a.service_id
    JOIN masters m ON m.id = a.master_id
    WHERE a.status = 'COMPLETED'
),
client_roles AS (
    SELECT user_id
    FROM user_roles
    WHERE role = 'CLIENT'
),
profile_data AS (
    SELECT
        p.user_id,
        p.full_name,
        p.birth_date,
        p.phone
    FROM profiles p
)
SELECT
    c.id AS client_id,
    pd.full_name,
    pd.birth_date,
    pd.phone,
    cmp.id AS appointment_id,
    cmp.master_id,
    cmp.service_id,
    cmp.appointment_date,
    cmp.created_at,
    cmp.price,
    cmp.category,
    cmp.service_name,
    cmp.master_name
FROM users c
JOIN client_roles cr ON cr.user_id = c.id
LEFT JOIN profile_data pd ON pd.user_id = c.id
LEFT JOIN completed cmp ON cmp.client_user_id = c.id
ORDER BY c.id, cmp.appointment_date NULLS LAST, cmp.created_at NULLS LAST
"""


@dataclass
class FavoriteResult:
    entity_id: Optional[str]
    score: float


def _safe_mode(series: pd.Series):
    series = series.dropna()
    if series.empty:
        return np.nan
    modes = series.mode()
    return modes.iloc[0] if not modes.empty else series.iloc[-1]


def _favorite_entity(group: pd.DataFrame, column: str, date_col: str = "appointment_date") -> FavoriteResult:
    valid = group.dropna(subset=[column]).copy()
    if valid.empty:
        return FavoriteResult(entity_id=None, score=0.0)

    total = len(valid)
    latest_date = valid[date_col].max()
    scores: dict[str, float] = {}

    for entity_id, sub in valid.groupby(column):
        freq_share = len(sub) / total
        recent_days = (latest_date - sub[date_col].max()).days if pd.notna(latest_date) and pd.notna(sub[date_col].max()) else 999
        recency_score = 1.0 / (1.0 + max(recent_days, 0))
        streak_bonus = 0.0
        tail = valid.sort_values(date_col)[column].tail(3).tolist()
        if tail and tail[-1] == entity_id:
            streak_bonus += 0.15
        if len(tail) >= 2 and tail[-2:] == [entity_id, entity_id]:
            streak_bonus += 0.15
        scores[str(entity_id)] = 0.6 * freq_share + 0.25 * recency_score + 0.15 * streak_bonus

    best_id = max(scores, key=scores.get)
    return FavoriteResult(entity_id=best_id, score=float(scores[best_id]))


def _calc_birthday_in_days(birth_date: pd.Timestamp | None, snapshot_date: pd.Timestamp) -> Optional[int]:
    if pd.isna(birth_date):
        return None
    bd = pd.Timestamp(birth_date)
    this_year = pd.Timestamp(year=snapshot_date.year, month=bd.month, day=bd.day)
    next_birthday = this_year if this_year >= snapshot_date.normalize() else pd.Timestamp(year=snapshot_date.year + 1, month=bd.month, day=bd.day)
    return int((next_birthday - snapshot_date.normalize()).days)


def load_raw_appointments() -> pd.DataFrame:
    with engine.connect() as conn:
        df = pd.read_sql(text(BASE_QUERY), conn)
    if not df.empty:
        for col in ["appointment_date", "created_at", "birth_date"]:
            if col in df.columns:
                df[col] = pd.to_datetime(df[col], errors="coerce")

        for col in ["appointment_date", "created_at", "birth_date"]:
            if col in df.columns:
                try:
                    df[col] = df[col].dt.tz_localize(None)
                except TypeError:
                    pass
                except AttributeError:
                    pass
    return df


def build_client_features(snapshot_date: Optional[str] = None) -> pd.DataFrame:
    raw = load_raw_appointments()
    if raw.empty:
        return pd.DataFrame()

    snap = pd.Timestamp(snapshot_date or pd.Timestamp.today().date()).tz_localize(None)

    raw["appointment_date"] = pd.to_datetime(raw["appointment_date"], errors="coerce")
    try:
        raw["appointment_date"] = raw["appointment_date"].dt.tz_localize(None)
    except TypeError:
        pass
    except AttributeError:
        pass

    raw = raw[(raw["appointment_date"].isna()) | (raw["appointment_date"] <= snap)].copy()

    rows: list[dict] = []
    for client_id, group in raw.groupby("client_id", dropna=False):
        group = group.sort_values(["appointment_date", "created_at"])
        visits = group.dropna(subset=["appointment_id"]).copy()

        visit_count = int(len(visits))
        last_visit_at = visits["appointment_date"].max() if visit_count else pd.NaT
        first_visit_at = visits["appointment_date"].min() if visit_count else pd.NaT
        recency_days = int((snap - last_visit_at.normalize()).days) if visit_count and pd.notna(last_visit_at) else 9999

        gaps = visits["appointment_date"].dropna().sort_values().diff().dt.days.dropna()
        avg_gap_days = float(gaps.mean()) if not gaps.empty else np.nan
        median_gap_days = float(gaps.median()) if not gaps.empty else np.nan
        std_gap_days = float(gaps.std()) if len(gaps) > 1 else 0.0
        last_gap_days = float(gaps.iloc[-1]) if not gaps.empty else np.nan

        visits_30d = int((visits["appointment_date"] >= snap - pd.Timedelta(days=30)).sum()) if visit_count else 0
        visits_90d = int((visits["appointment_date"] >= snap - pd.Timedelta(days=90)).sum()) if visit_count else 0
        visits_180d = int((visits["appointment_date"] >= snap - pd.Timedelta(days=180)).sum()) if visit_count else 0

        spend_90d = float(visits.loc[visits["appointment_date"] >= snap - pd.Timedelta(days=90), "price"].fillna(0).sum()) if visit_count else 0.0
        spend_180d = float(visits.loc[visits["appointment_date"] >= snap - pd.Timedelta(days=180), "price"].fillna(0).sum()) if visit_count else 0.0
        avg_check = float(visits["price"].mean()) if visit_count else 0.0
        max_check = float(visits["price"].max()) if visit_count else 0.0

        favorite_master = _favorite_entity(visits, "master_id") if visit_count else FavoriteResult(None, 0.0)
        favorite_service = _favorite_entity(visits, "service_id") if visit_count else FavoriteResult(None, 0.0)

        favorite_master_name = None
        favorite_service_name = None
        favorite_service_category = None
        if visit_count and favorite_master.entity_id:
            fm_visits = visits[visits["master_id"] == favorite_master.entity_id]
            if not fm_visits.empty:
                favorite_master_name = fm_visits["master_name"].dropna().iloc[-1] if fm_visits["master_name"].notna().any() else None
        if visit_count and favorite_service.entity_id:
            fs_visits = visits[visits["service_id"] == favorite_service.entity_id]
            if not fs_visits.empty:
                favorite_service_name = fs_visits["service_name"].dropna().iloc[-1] if fs_visits["service_name"].notna().any() else None
                favorite_service_category = fs_visits["category"].dropna().iloc[-1] if fs_visits["category"].notna().any() else None

        preferred_weekday = int(_safe_mode(visits["appointment_date"].dt.weekday)) if visit_count else -1
        last_service_id = visits["service_id"].iloc[-1] if visit_count else None
        last_master_id = visits["master_id"].iloc[-1] if visit_count else None
        last_service_name = visits["service_name"].iloc[-1] if visit_count and visits["service_name"].notna().any() else None
        last_master_name = visits["master_name"].iloc[-1] if visit_count and visits["master_name"].notna().any() else None
        last_service_category = visits["category"].iloc[-1] if visit_count and visits["category"].notna().any() else None
        dominant_category = _safe_mode(visits["category"]) if visit_count and visits["category"].notna().any() else None

        days_since_favorite_service = None
        if visit_count and favorite_service.entity_id:
            fs_visits = visits[visits["service_id"] == favorite_service.entity_id]
            if not fs_visits.empty:
                days_since_favorite_service = int((snap - fs_visits["appointment_date"].max().normalize()).days)

        birthday_in_days = _calc_birthday_in_days(group["birth_date"].dropna().iloc[0] if group["birth_date"].notna().any() else None, snap)

        avg_gap_fallback = avg_gap_days if pd.notna(avg_gap_days) and avg_gap_days > 0 else 30.0
        recency_to_avg_gap = float(recency_days / avg_gap_fallback)

        rows.append({
            "client_id": client_id,
            "snapshot_date": snap.date(),
            "full_name": group["full_name"].dropna().iloc[0] if group["full_name"].notna().any() else None,
            "phone": group["phone"].dropna().iloc[0] if group["phone"].notna().any() else None,
            "birth_date": group["birth_date"].dropna().iloc[0].date() if group["birth_date"].notna().any() else None,
            "visit_count": visit_count,
            "first_visit_at": first_visit_at.date().isoformat() if pd.notna(first_visit_at) else None,
            "last_visit_at": last_visit_at.date().isoformat() if pd.notna(last_visit_at) else None,
            "recency_days": recency_days,
            "avg_gap_days": round(avg_gap_days, 3) if pd.notna(avg_gap_days) else None,
            "median_gap_days": round(median_gap_days, 3) if pd.notna(median_gap_days) else None,
            "std_gap_days": round(std_gap_days, 3),
            "last_gap_days": round(last_gap_days, 3) if pd.notna(last_gap_days) else None,
            "recency_to_avg_gap": round(recency_to_avg_gap, 3),
            "visits_30d": visits_30d,
            "visits_90d": visits_90d,
            "visits_180d": visits_180d,
            "spend_90d": round(spend_90d, 2),
            "spend_180d": round(spend_180d, 2),
            "avg_check": round(avg_check, 2),
            "max_check": round(max_check, 2),
            "favorite_master_id": favorite_master.entity_id,
            "favorite_master_score": round(favorite_master.score, 4),
            "favorite_master_name": favorite_master_name,
            "favorite_service_id": favorite_service.entity_id,
            "favorite_service_score": round(favorite_service.score, 4),
            "favorite_service_name": favorite_service_name,
            "favorite_service_category": favorite_service_category,
            "preferred_weekday": preferred_weekday,
            "last_service_id": last_service_id,
            "last_service_name": last_service_name,
            "last_service_category": last_service_category,
            "last_master_id": last_master_id,
            "last_master_name": last_master_name,
            "dominant_category": dominant_category,
            "days_since_favorite_service": days_since_favorite_service,
            "birthday_in_days": birthday_in_days,
        })

    return pd.DataFrame(rows)