from __future__ import annotations

from functools import lru_cache
from typing import Any, Dict, List, Optional

import joblib
import pandas as pd
from catboost import CatBoostClassifier

from app.core.config import settings


OFFER_METADATA: dict[str, dict[str, str]] = {
    "birthday_bonus": {
        "segment": "birthday",
        "benefit": "gift_addon",
        "offer_title": "Бонус ко дню рождения",
        "offer_reason": "Модель считает, что лучше сработает персональный бонус к дню рождения.",
    },
    "winback_offer": {
        "segment": "winback",
        "benefit": "discount_10",
        "offer_title": "Специальное персональное предложение",
        "offer_reason": "Модель выбрала более заметное персональное предложение.",
    },
    "service_repeat_offer": {
        "segment": "repeat_due",
        "benefit": "priority_slot",
        "offer_title": "Напоминание о повторной записи",
        "offer_reason": "Модель считает, что клиенту лучше предложить повтор привычной услуги.",
    },
    "reactivation_soft": {
        "segment": "soft_reactivation",
        "benefit": "priority_slot",
        "offer_title": "Мягкое напоминание",
        "offer_reason": "Модель выбрала мягкое напоминание без агрессивной скидки.",
    },
    "loyalty_bonus": {
        "segment": "retention",
        "benefit": "gift_addon",
        "offer_title": "Бонус лояльному клиенту",
        "offer_reason": "Модель считает, что лучше усилить лояльность, а не давить скидкой.",
    },
    "premium_upgrade": {
        "segment": "retention",
        "benefit": "premium_upgrade",
        "offer_title": "Персональный апгрейд",
        "offer_reason": "Модель выбрала апгрейд к более сильному предложению или чеку.",
    },
    "priority_slot": {
        "segment": "retention",
        "benefit": "priority_slot",
        "offer_title": "Удобное окно под запись",
        "offer_reason": "Модель считает, что клиенту достаточно удобного времени и привычного мастера.",
    },
}


def _first_name(full_name: Optional[str]) -> str:
    if not full_name:
        return "Здравствуйте"
    parts = str(full_name).split()
    return parts[1] if len(parts) >= 2 else parts[0]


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
def _load_offer_model() -> tuple[CatBoostClassifier, dict] | tuple[None, None]:
    model_path = settings.model_dir_path / "offer_recommender_model.cbm"
    meta_path = settings.model_dir_path / "offer_recommender_model_meta.joblib"
    if not model_path.exists() or not meta_path.exists():
        return None, None
    model = CatBoostClassifier()
    model.load_model(str(model_path))
    meta = joblib.load(meta_path)
    return model, meta


def _priority_from_scores(offer_type: str, return_30d_score: float, offer_prob: float, churn_score: float) -> str:
    if offer_type in {"birthday_bonus", "winback_offer"}:
        return "high"
    if churn_score >= 0.72 or offer_prob >= 0.7:
        return "high"
    if return_30d_score >= 0.65 and offer_type in {"priority_slot", "loyalty_bonus", "premium_upgrade"}:
        return "medium"
    return "medium" if offer_prob >= 0.45 else "low"


def _why_now(row: Dict[str, Any], offer_type: str, offer_prob: float) -> str:
    reasons: List[str] = []
    birthday_in_days = row.get("birthday_in_days")
    if birthday_in_days is not None and 0 <= _to_int(birthday_in_days, 999) <= 14:
        reasons.append(f"день рождения через {_to_int(birthday_in_days)} дн.")
    recency_days = _to_int(row.get("recency_days"), 9999)
    avg_gap_days = _to_float(row.get("avg_gap_days"), 30.0)
    reasons.append(f"прошло {recency_days} дн. после последнего визита")
    if avg_gap_days > 0:
        reasons.append(f"обычный интервал около {round(avg_gap_days)} дн.")
    if row.get("next_best_service_name"):
        reasons.append(f"лучше звать на {row.get('next_best_service_name')}")
    reasons.append(f"уверенность модели {offer_prob:.2f}")
    return "; ".join(reasons[:4])


def _legacy_offer(row: Dict[str, Any]) -> Dict[str, Any]:
    churn_score = _to_float(row.get("churn_score"), 0.0)
    return_30d_score = _to_float(row.get("return_30d_score"), 0.0)
    birthday_in_days = row.get("birthday_in_days")
    visit_count = _to_int(row.get("visit_count"), 0)
    recency_days = _to_int(row.get("recency_days"), 9999)
    avg_gap_days = _to_float(row.get("avg_gap_days"), 30.0)
    ratio = recency_days / max(avg_gap_days, 1.0)

    if birthday_in_days is not None and 0 <= _to_int(birthday_in_days, 999) <= 14:
        offer_type = "birthday_bonus"
    elif churn_score >= 0.8 and visit_count >= 2:
        offer_type = "winback_offer"
    elif ratio >= 1.05 and visit_count >= 2:
        offer_type = "service_repeat_offer"
    elif return_30d_score < 0.25 and churn_score >= 0.55:
        offer_type = "reactivation_soft"
    else:
        offer_type = "priority_slot"

    meta = OFFER_METADATA[offer_type]
    offer_prob = 0.55
    return {
        **meta,
        "offer_type": offer_type,
        "why_now": _why_now(row, offer_type, offer_prob),
        "priority": _priority_from_scores(offer_type, return_30d_score, offer_prob, churn_score),
        "best_contact_hour": 18 if churn_score >= 0.6 else 12,
        "offer_model_score": None,
        "offer_alternatives": [{"offer_type": offer_type, "score": offer_prob}],
    }


def choose_offer(row: Dict[str, Any]) -> Dict[str, Any]:
    model, meta = _load_offer_model()
    if model is None or meta is None:
        return _legacy_offer(row)

    frame = pd.DataFrame([{k: row.get(k) for k in meta["feature_cols"]}])
    for col in meta.get("cat_cols", []):
        if col in frame.columns:
            frame[col] = frame[col].astype(str)

    probabilities = model.predict_proba(frame)[0]
    class_names = meta.get("class_names") or [str(c) for c in model.classes_]
    ranked = sorted(zip(class_names, probabilities), key=lambda x: float(x[1]), reverse=True)
    offer_type, offer_prob = ranked[0][0], float(ranked[0][1])
    if offer_type not in OFFER_METADATA:
        offer_type = "priority_slot"

    churn_score = _to_float(row.get("churn_score"), 0.0)
    return_30d_score = _to_float(row.get("return_30d_score"), 0.0)
    meta_info = OFFER_METADATA[offer_type]
    best_hour = 18 if churn_score >= 0.6 else 12

    return {
        **meta_info,
        "offer_type": offer_type,
        "why_now": _why_now(row, offer_type, offer_prob),
        "priority": _priority_from_scores(offer_type, return_30d_score, offer_prob, churn_score),
        "best_contact_hour": best_hour,
        "offer_model_score": round(offer_prob, 6),
        "offer_alternatives": [
            {"offer_type": label, "score": round(float(score), 6)}
            for label, score in ranked[:4]
        ],
    }


def build_message_preview(row: Dict[str, Any]) -> str:
    name = _first_name(row.get("full_name"))
    offer_type = row.get("offer_type") or "priority_slot"
    service_name = row.get("next_best_service_name") or row.get("favorite_service_name") or "вашу любимую услугу"
    master_name = row.get("next_best_master_name") or row.get("favorite_master_name") or "вашего мастера"
    confidence = _to_float(row.get("master_service_confidence"), 0.0)

    can_name_both = bool(service_name and master_name and confidence >= 0.38)
    can_name_service = bool(service_name)
    can_name_master = bool(master_name)

    if offer_type == "birthday_bonus":
        if can_name_both:
            return (
                f"{name}, с наступающим днем рождения! Для вас подготовили бонус на {service_name} у {master_name}. "
                f"Есть удобные окна на ближайшие дни. Записать вас?"
            )
        return f"{name}, с наступающим днем рождения! Для вас подготовили персональный бонус на запись в ближайшие дни. Записать вас?"

    if offer_type == "winback_offer":
        if can_name_both:
            return (
                f"{name}, давно вас не видели. Для вас подготовили персональное предложение на {service_name} к {master_name}. "
                f"Могу сразу подобрать удобное окно."
            )
        return f"{name}, давно вас не видели. Для вас подготовили персональное предложение. Подобрать удобное время?"

    if offer_type == "service_repeat_offer":
        if can_name_both:
            return f"{name}, похоже, подходит время для повторной записи на {service_name} к {master_name}. Предложить ближайшие окна?"
        return f"{name}, похоже, подходит время для повторной записи. Могу быстро подобрать удобное время."

    if offer_type == "reactivation_soft":
        return f"{name}, будем рады снова видеть вас у нас. Если запись актуальна, подберу спокойный и удобный вариант без лишней спешки."

    if offer_type == "loyalty_bonus":
        if can_name_both:
            return f"{name}, для вас как для постоянного клиента подготовили бонус на {service_name} к {master_name}. Показать удобные окна?"
        return f"{name}, для вас подготовили бонус как для постоянного клиента. Если актуально, подберу удобное время."

    if offer_type == "premium_upgrade":
        if can_name_both:
            return f"{name}, для вас есть персональный апгрейд на {service_name} к {master_name}. Могу предложить лучшие ближайшие окна."
        if can_name_service:
            return f"{name}, для вас есть персональный апгрейд на {service_name}. Если интересно, подберу ближайшее удобное время."
        return f"{name}, для вас есть персональное предложение с апгрейдом. Если актуально, подберу удобное время."

    if can_name_both:
        return f"{name}, у {master_name} есть удобное окно на {service_name}. Если хотите, быстро предложу комфортное время."
    if can_name_service:
        return f"{name}, можем подобрать удобное время на {service_name}. Если актуально, предложу ближайшие окна."
    if can_name_master:
        return f"{name}, у {master_name} есть удобное окно на ближайшие дни. Если хотите, подберу комфортное время."
    return f"{name}, можем подобрать для вас удобное время на ближайшие дни. Если актуально, предложу лучшие окна."
