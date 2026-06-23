from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterable, List, Optional

import numpy as np
import pandas as pd

from app.features.build_client_features import build_client_features, load_raw_appointments


@dataclass
class RecommendationDatasetConfig:
    horizon_days: int = 45
    lookback_days: int = 360
    step_days: int = 14
    min_history_visits: int = 1
    pair_negative_samples: int = 8


OFFER_LABELS = [
    "birthday_bonus",
    "winback_offer",
    "service_repeat_offer",
    "reactivation_soft",
    "loyalty_bonus",
    "premium_upgrade",
    "priority_slot",
]


def _generate_snapshot_dates(min_date: pd.Timestamp, max_date: pd.Timestamp, step_days: int) -> Iterable[pd.Timestamp]:
    current = min_date.normalize()
    while current <= max_date.normalize():
        yield current
        current += pd.Timedelta(days=step_days)


def _prepare_completed() -> pd.DataFrame:
    raw = load_raw_appointments()
    completed = raw.dropna(subset=["appointment_id"]).copy()
    if completed.empty:
        return completed
    completed = completed.sort_values(["client_id", "appointment_date", "created_at"]).reset_index(drop=True)
    return completed


def _snapshot_window(completed: pd.DataFrame, config: RecommendationDatasetConfig) -> tuple[pd.Timestamp, pd.Timestamp] | tuple[None, None]:
    if completed.empty:
        return None, None
    min_completed_date = completed["appointment_date"].min().normalize()
    max_completed_date = completed["appointment_date"].max().normalize()
    max_snapshot_date = max_completed_date - pd.Timedelta(days=config.horizon_days)
    if max_snapshot_date < min_completed_date:
        return None, None

    available_history_days = int((max_snapshot_date - min_completed_date).days)
    effective_lookback_days = min(config.lookback_days, max(0, available_history_days))
    min_snapshot_date = min_completed_date + pd.Timedelta(days=effective_lookback_days)
    if min_snapshot_date > max_snapshot_date:
        min_snapshot_date = min_completed_date
    return min_snapshot_date, max_snapshot_date


def _future_lookup(completed: pd.DataFrame, snapshot_date: pd.Timestamp, horizon_days: int) -> pd.DataFrame:
    future_start = snapshot_date + pd.Timedelta(days=1)
    future_end = snapshot_date + pd.Timedelta(days=horizon_days)
    future = completed[(completed["appointment_date"] >= future_start) & (completed["appointment_date"] <= future_end)].copy()
    if future.empty:
        return pd.DataFrame(columns=completed.columns)
    future = future.sort_values(["client_id", "appointment_date", "created_at"])
    next_visit = future.groupby("client_id", as_index=False).first()
    next_visit["days_until_next_visit"] = (next_visit["appointment_date"] - snapshot_date.normalize()).dt.days.astype(int)
    return next_visit


def _derive_offer_label(feature_row: pd.Series, next_visit: Optional[pd.Series]) -> str:
    visit_count = int(feature_row.get("visit_count") or 0)
    birthday_in_days = feature_row.get("birthday_in_days")
    recency_days = float(feature_row.get("recency_days") or 9999)
    avg_gap_days = float(feature_row.get("avg_gap_days") or 30.0)
    avg_gap_days = avg_gap_days if avg_gap_days > 0 else 30.0
    ratio = recency_days / max(avg_gap_days, 1.0)
    avg_check = float(feature_row.get("avg_check") or 0.0)
    spend_180d = float(feature_row.get("spend_180d") or 0.0)
    visits_180d = int(feature_row.get("visits_180d") or 0)

    if birthday_in_days is not None and 0 <= int(birthday_in_days) <= 14:
        return "birthday_bonus"

    if next_visit is None:
        if visit_count >= 2 and ratio >= 1.75:
            return "winback_offer"
        if ratio >= 1.15:
            return "reactivation_soft"
        return "priority_slot"

    next_service_id = str(next_visit.get("next_service_id") or next_visit.get("service_id")) if pd.notna(next_visit.get("next_service_id") or next_visit.get("service_id")) else None
    next_service_category = next_visit.get("next_category") if next_visit.get("next_category") is not None else next_visit.get("category")
    next_price = float(next_visit.get("next_price") or next_visit.get("price") or 0.0)
    days_until_next_visit = int(next_visit.get("days_until_next_visit") or 999)

    favorite_service_id = str(feature_row.get("favorite_service_id")) if pd.notna(feature_row.get("favorite_service_id")) else None
    last_service_id = str(feature_row.get("last_service_id")) if pd.notna(feature_row.get("last_service_id")) else None
    favorite_service_category = feature_row.get("favorite_service_category")
    last_service_category = feature_row.get("last_service_category")

    if ratio >= 1.65 and days_until_next_visit >= max(10, int(avg_gap_days * 0.7)):
        return "winback_offer"

    is_repeat = (
        (favorite_service_id and next_service_id == favorite_service_id)
        or (last_service_id and next_service_id == last_service_id)
        or (favorite_service_category and next_service_category == favorite_service_category)
        or (last_service_category and next_service_category == last_service_category)
    )
    if is_repeat and ratio >= 0.95:
        return "service_repeat_offer"

    if visit_count >= 6 and visits_180d >= 3 and spend_180d >= max(avg_check, 1.0) * 3.0:
        if next_price >= max(avg_check, 1.0) * 1.08:
            return "premium_upgrade"
        return "loyalty_bonus"

    if next_price >= max(avg_check, 1.0) * 1.18:
        return "premium_upgrade"

    if ratio >= 1.1:
        return "reactivation_soft"

    return "priority_slot"


def build_offer_dataset(config: RecommendationDatasetConfig = RecommendationDatasetConfig()) -> pd.DataFrame:
    completed = _prepare_completed()
    min_snapshot_date, max_snapshot_date = _snapshot_window(completed, config)
    if min_snapshot_date is None or max_snapshot_date is None:
        return pd.DataFrame()

    all_rows: List[pd.DataFrame] = []
    for snapshot_date in _generate_snapshot_dates(min_snapshot_date, max_snapshot_date, config.step_days):
        features = build_client_features(snapshot_date=str(snapshot_date.date()))
        if features.empty:
            continue
        features = features[features["visit_count"] >= config.min_history_visits].copy()
        next_visit = _future_lookup(completed, snapshot_date, config.horizon_days)
        if not next_visit.empty:
            merge_cols = [
                "client_id",
                "appointment_id",
                "master_id",
                "service_id",
                "appointment_date",
                "price",
                "category",
                "service_name",
                "master_name",
                "days_until_next_visit",
            ]
            next_visit = next_visit[merge_cols].rename(columns={
                "appointment_id": "next_appointment_id",
                "master_id": "next_master_id",
                "service_id": "next_service_id",
                "appointment_date": "next_appointment_date",
                "price": "next_price",
                "category": "next_category",
                "service_name": "next_service_name",
                "master_name": "next_master_name",
            })
            features = features.merge(next_visit, on="client_id", how="left")
        else:
            features["next_appointment_id"] = np.nan
            features["next_master_id"] = np.nan
            features["next_service_id"] = np.nan
            features["next_appointment_date"] = pd.NaT
            features["next_price"] = np.nan
            features["next_category"] = np.nan
            features["next_service_name"] = np.nan
            features["next_master_name"] = np.nan
            features["days_until_next_visit"] = np.nan

        labels: List[str] = []
        target_return_45d: List[int] = []
        for _, row in features.iterrows():
            nv = row if pd.notna(row.get("next_appointment_id")) else None
            labels.append(_derive_offer_label(row, nv))
            target_return_45d.append(1 if nv is not None else 0)

        features["offer_label"] = labels
        features["target_return_45d"] = target_return_45d
        all_rows.append(features)

    dataset = pd.concat(all_rows, ignore_index=True) if all_rows else pd.DataFrame()
    if dataset.empty:
        return dataset

    label_counts = dataset["offer_label"].value_counts()
    rare_labels = set(label_counts[label_counts < 4].index)
    if rare_labels:
        dataset["offer_label"] = dataset["offer_label"].apply(lambda x: "priority_slot" if x in rare_labels else x)
    return dataset


def _pair_catalog(completed: pd.DataFrame) -> pd.DataFrame:
    if completed.empty:
        return pd.DataFrame(columns=["master_id", "service_id", "category", "service_name", "master_name", "price", "pair_count", "master_count", "service_count"])

    pair_counts = (
        completed.groupby(["master_id", "service_id", "category", "service_name", "master_name"], dropna=False)
        .agg(pair_count=("appointment_id", "count"), price=("price", "median"))
        .reset_index()
    )
    master_counts = completed.groupby("master_id").agg(master_count=("appointment_id", "count")).reset_index()
    service_counts = completed.groupby("service_id").agg(service_count=("appointment_id", "count")).reset_index()
    pair_counts = pair_counts.merge(master_counts, on="master_id", how="left")
    pair_counts = pair_counts.merge(service_counts, on="service_id", how="left")
    return pair_counts.sort_values(["pair_count", "service_count", "master_count"], ascending=False).reset_index(drop=True)


def _candidate_pairs(feature_row: pd.Series, actual_pair: tuple[Optional[str], Optional[str]], catalog: pd.DataFrame, negative_samples: int) -> List[dict]:
    candidates: List[dict] = []
    seen: set[tuple[str, str]] = set()

    def add(master_id: Optional[str], service_id: Optional[str]) -> None:
        if not master_id or not service_id:
            return
        key = (str(master_id), str(service_id))
        if key in seen:
            return
        match = catalog[(catalog["master_id"].astype(str) == key[0]) & (catalog["service_id"].astype(str) == key[1])]
        if match.empty:
            return
        row = match.iloc[0].to_dict()
        row["master_id"] = key[0]
        row["service_id"] = key[1]
        candidates.append(row)
        seen.add(key)

    actual_master_id, actual_service_id = actual_pair
    add(actual_master_id, actual_service_id)
    add(feature_row.get("favorite_master_id"), feature_row.get("favorite_service_id"))
    add(feature_row.get("last_master_id"), feature_row.get("last_service_id"))

    favorite_service_id = str(feature_row.get("favorite_service_id")) if pd.notna(feature_row.get("favorite_service_id")) else None
    last_service_id = str(feature_row.get("last_service_id")) if pd.notna(feature_row.get("last_service_id")) else None
    dominant_category = feature_row.get("dominant_category")
    favorite_category = feature_row.get("favorite_service_category")
    last_category = feature_row.get("last_service_category")

    filtered_sets = [
        catalog[catalog["service_id"].astype(str) == favorite_service_id] if favorite_service_id else pd.DataFrame(),
        catalog[catalog["service_id"].astype(str) == last_service_id] if last_service_id else pd.DataFrame(),
        catalog[catalog["category"] == favorite_category] if favorite_category else pd.DataFrame(),
        catalog[catalog["category"] == last_category] if last_category else pd.DataFrame(),
        catalog[catalog["category"] == dominant_category] if dominant_category else pd.DataFrame(),
        catalog,
    ]

    for subset in filtered_sets:
        if subset.empty:
            continue
        for _, row in subset.head(max(negative_samples, 4)).iterrows():
            add(row.get("master_id"), row.get("service_id"))
            if len(candidates) >= negative_samples + 1:
                break
        if len(candidates) >= negative_samples + 1:
            break

    return candidates[: negative_samples + 1]


def _build_pair_candidate_row(feature_row: pd.Series, candidate: dict, actual_pair: tuple[Optional[str], Optional[str]]) -> dict:
    candidate_master_id = str(candidate.get("master_id")) if pd.notna(candidate.get("master_id")) else None
    candidate_service_id = str(candidate.get("service_id")) if pd.notna(candidate.get("service_id")) else None
    favorite_master_id = str(feature_row.get("favorite_master_id")) if pd.notna(feature_row.get("favorite_master_id")) else None
    favorite_service_id = str(feature_row.get("favorite_service_id")) if pd.notna(feature_row.get("favorite_service_id")) else None
    last_master_id = str(feature_row.get("last_master_id")) if pd.notna(feature_row.get("last_master_id")) else None
    last_service_id = str(feature_row.get("last_service_id")) if pd.notna(feature_row.get("last_service_id")) else None

    service_category = candidate.get("category")
    avg_check = float(feature_row.get("avg_check") or 0.0)
    candidate_price = float(candidate.get("price") or 0.0)
    price_to_avg_check = candidate_price / max(avg_check, 1.0)

    return {
        **feature_row.to_dict(),
        "candidate_master_id": candidate_master_id,
        "candidate_service_id": candidate_service_id,
        "candidate_service_category": service_category,
        "candidate_service_name": candidate.get("service_name"),
        "candidate_master_name": candidate.get("master_name"),
        "candidate_price": candidate_price,
        "candidate_pair_count": int(candidate.get("pair_count") or 0),
        "candidate_master_count": int(candidate.get("master_count") or 0),
        "candidate_service_count": int(candidate.get("service_count") or 0),
        "candidate_is_favorite_master": int(candidate_master_id == favorite_master_id) if candidate_master_id and favorite_master_id else 0,
        "candidate_is_favorite_service": int(candidate_service_id == favorite_service_id) if candidate_service_id and favorite_service_id else 0,
        "candidate_is_last_master": int(candidate_master_id == last_master_id) if candidate_master_id and last_master_id else 0,
        "candidate_is_last_service": int(candidate_service_id == last_service_id) if candidate_service_id and last_service_id else 0,
        "candidate_category_matches_favorite": int(bool(service_category and feature_row.get("favorite_service_category") and service_category == feature_row.get("favorite_service_category"))),
        "candidate_category_matches_last": int(bool(service_category and feature_row.get("last_service_category") and service_category == feature_row.get("last_service_category"))),
        "candidate_category_matches_dominant": int(bool(service_category and feature_row.get("dominant_category") and service_category == feature_row.get("dominant_category"))),
        "candidate_price_to_avg_check": round(price_to_avg_check, 4),
        "target_pair": int((candidate_master_id, candidate_service_id) == actual_pair),
    }


def build_pair_ranking_dataset(config: RecommendationDatasetConfig = RecommendationDatasetConfig()) -> pd.DataFrame:
    completed = _prepare_completed()
    min_snapshot_date, max_snapshot_date = _snapshot_window(completed, config)
    if min_snapshot_date is None or max_snapshot_date is None:
        return pd.DataFrame()

    catalog = _pair_catalog(completed)
    if catalog.empty:
        return pd.DataFrame()

    rows: List[dict] = []
    for snapshot_date in _generate_snapshot_dates(min_snapshot_date, max_snapshot_date, config.step_days):
        features = build_client_features(snapshot_date=str(snapshot_date.date()))
        if features.empty:
            continue
        features = features[features["visit_count"] >= config.min_history_visits].copy()
        next_visit = _future_lookup(completed, snapshot_date, config.horizon_days)
        if next_visit.empty:
            continue
        next_by_client: Dict[str, pd.Series] = {str(r["client_id"]): r for _, r in next_visit.iterrows()}

        for _, feature_row in features.iterrows():
            client_id = str(feature_row.get("client_id"))
            actual = next_by_client.get(client_id)
            if actual is None:
                continue
            actual_pair = (
                str(actual.get("master_id")) if pd.notna(actual.get("master_id")) else None,
                str(actual.get("service_id")) if pd.notna(actual.get("service_id")) else None,
            )
            candidates = _candidate_pairs(feature_row, actual_pair, catalog, config.pair_negative_samples)
            for candidate in candidates:
                rows.append(_build_pair_candidate_row(feature_row, candidate, actual_pair))

    dataset = pd.DataFrame(rows)
    if dataset.empty:
        return dataset
    return dataset
