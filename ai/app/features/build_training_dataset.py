from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import pandas as pd

from app.features.build_client_features import build_client_features, load_raw_appointments


@dataclass
class DatasetBuildConfig:
    horizon_days: int = 30
    lookback_days: int = 360
    step_days: int = 14
    min_history_visits: int = 1


def _generate_snapshot_dates(min_date: pd.Timestamp, max_date: pd.Timestamp, step_days: int) -> Iterable[pd.Timestamp]:
    current = min_date.normalize()
    while current <= max_date.normalize():
        yield current
        current += pd.Timedelta(days=step_days)


def build_return_dataset(config: DatasetBuildConfig = DatasetBuildConfig()) -> pd.DataFrame:
    raw = load_raw_appointments()
    completed = raw.dropna(subset=["appointment_id"]).copy()
    if completed.empty:
        return pd.DataFrame()

    completed = completed.sort_values(["client_id", "appointment_date", "created_at"])
    min_completed_date = completed["appointment_date"].min().normalize()
    max_completed_date = completed["appointment_date"].max().normalize()
    max_snapshot_date = max_completed_date - pd.Timedelta(days=config.horizon_days)
    if max_snapshot_date < min_completed_date:
        return pd.DataFrame()

    available_history_days = int((max_snapshot_date - min_completed_date).days)
    effective_lookback_days = min(config.lookback_days, max(0, available_history_days))
    min_snapshot_date = min_completed_date + pd.Timedelta(days=effective_lookback_days)

    # Cold-start friendly fallback for small demo datasets.
    if min_snapshot_date > max_snapshot_date:
        min_snapshot_date = min_completed_date

    all_rows = []
    for snapshot_date in _generate_snapshot_dates(min_snapshot_date, max_snapshot_date, config.step_days):
        features = build_client_features(snapshot_date=str(snapshot_date.date()))
        if features.empty:
            continue

        future_start = snapshot_date + pd.Timedelta(days=1)
        future_end = snapshot_date + pd.Timedelta(days=config.horizon_days)

        future_visits = completed[
            (completed["appointment_date"] >= future_start) &
            (completed["appointment_date"] <= future_end)
        ][["client_id", "appointment_id"]].drop_duplicates()
        future_visits["target_return_30d"] = 1

        features = features.merge(future_visits[["client_id", "target_return_30d"]], on="client_id", how="left")
        features["target_return_30d"] = features["target_return_30d"].fillna(0).astype(int)
        features = features[features["visit_count"] >= config.min_history_visits].copy()
        all_rows.append(features)

    return pd.concat(all_rows, ignore_index=True) if all_rows else pd.DataFrame()
