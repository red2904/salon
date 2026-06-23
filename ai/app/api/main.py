from __future__ import annotations

from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.core.config import settings
from app.core.db import engine
from app.services.llm_offer_text import build_template_offer_message, generate_offer_message_llm
from app.models.predict_batch import score_clients, write_predictions
from app.models.train_offer_model import train_offer_model
from app.models.train_pair_ranker import train_pair_ranker
from app.models.train_return_30d import train_model as train_return_model

app = FastAPI(title="Salon Recommendations API", version="2.0.0")


@app.get("/health")
def health():
    return {"status": "ok"}


class GenerateOfferMessageBody(BaseModel):
    full_name: Optional[str] = None
    recommended_segment: Optional[str] = None
    recommended_offer_type: Optional[str] = None
    offer_title: Optional[str] = None
    why_now: Optional[str] = None
    next_best_master_name: Optional[str] = None
    next_best_service_name: Optional[str] = None
    favorite_master_name: Optional[str] = None
    favorite_service_name: Optional[str] = None
    master_service_confidence: Optional[float] = None
    message_preview: Optional[str] = None
    booking_url: str = Field(default="https://salon.rpdx.ru/auth")
    prefer_llm: bool = True


@app.post("/messages/generate-offer")
def post_generate_offer_message(body: GenerateOfferMessageBody):
    if not body.prefer_llm:
        text_out = build_template_offer_message(
            full_name=body.full_name,
            recommended_segment=body.recommended_segment,
            recommended_offer_type=body.recommended_offer_type,
            offer_title=body.offer_title,
            why_now=body.why_now,
            next_best_master_name=body.next_best_master_name,
            next_best_service_name=body.next_best_service_name,
            favorite_master_name=body.favorite_master_name,
            favorite_service_name=body.favorite_service_name,
            master_service_confidence=body.master_service_confidence,
            booking_url=body.booking_url,
        )
        return {"message": text_out, "source": "template"}

    text_out, source = generate_offer_message_llm(
        full_name=body.full_name,
        recommended_segment=body.recommended_segment,
        recommended_offer_type=body.recommended_offer_type,
        offer_title=body.offer_title,
        why_now=body.why_now,
        next_best_master_name=body.next_best_master_name,
        next_best_service_name=body.next_best_service_name,
        favorite_master_name=body.favorite_master_name,
        favorite_service_name=body.favorite_service_name,
        master_service_confidence=body.master_service_confidence,
        message_preview=body.message_preview,
        booking_url=body.booking_url,
    )
    return {"message": text_out, "source": source}


@app.post("/score/rebuild")
def rebuild_scores():
    df = score_clients()
    write_predictions(df)
    return {"status": "ok", "scored_clients": int(len(df))}




@app.post("/train/rebuild-models")
def rebuild_models():
    return {
        "status": "ok",
        "return_30d": train_return_model(),
        "offer_recommender": train_offer_model(),
        "master_service_ranker": train_pair_ranker(),
    }


@app.get("/recommendations")
def list_recommendations(
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    segment: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    offer_type: Optional[str] = Query(default=None),
    client_id: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None, description="Поиск по имени или телефону"),
):
    filters = []
    params: dict = {"limit": min(limit, settings.top_n_recommendations), "offset": offset}

    if segment:
        filters.append("mp.recommended_segment = :segment")
        params["segment"] = segment
    if priority:
        filters.append("mp.priority = :priority")
        params["priority"] = priority
    if offer_type:
        filters.append("mp.recommended_offer_type = :offer_type")
        params["offer_type"] = offer_type
    if client_id:
        filters.append("mp.client_id = CAST(:client_id AS uuid)")
        params["client_id"] = client_id
    if q:
        filters.append("(COALESCE(p.full_name, '') ILIKE :q OR COALESCE(p.phone, '') ILIKE :q)")
        params["q"] = f"%{q}%"

    where_sql = f"WHERE {' AND '.join(filters)}" if filters else ""

    base_sql = f"""
    FROM ml_predictions mp
    LEFT JOIN profiles p ON p.user_id = mp.client_id
    {where_sql}
    """

    count_sql = text(f"SELECT COUNT(*) {base_sql}")

    data_sql = text(f"""
    SELECT
        mp.client_id,
        p.full_name,
        p.phone,
        mp.snapshot_date,
        mp.churn_score,
        mp.return_30d_score,
        mp.favorite_master_id,
        mp.favorite_service_id,
        mp.recommended_segment,
        mp.recommended_offer_type,
        mp.recommended_benefit,
        mp.offer_title,
        mp.offer_reason,
        mp.why_now,
        mp.priority,
        mp.next_best_master_id,
        mp.next_best_service_id,
        mp.next_best_master_name,
        mp.next_best_service_name,
        mp.master_service_confidence,
        mp.master_service_reason,
        mp.offer_model_score,
        mp.pair_model_score,
        mp.overall_confidence,
        mp.recommendation_mode,
        mp.best_contact_hour,
        mp.message_preview,
        mp.raw_payload,
        mp.updated_at
        {base_sql}
    ORDER BY
        CASE mp.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        mp.churn_score DESC,
        mp.return_30d_score ASC,
        mp.updated_at DESC
    LIMIT :limit OFFSET :offset
    """)

    with engine.connect() as conn:
        total = conn.execute(count_sql, params).scalar_one()
        rows = conn.execute(data_sql, params).mappings().all()

    return {
        "items": [dict(r) for r in rows],
        "paging": {
            "limit": limit,
            "offset": offset,
            "total": int(total),
        },
        "filters": {
            "segment": segment,
            "priority": priority,
            "offer_type": offer_type,
            "client_id": client_id,
            "q": q,
        },
    }


@app.get("/recommendations/top")
def top_recommendations(limit: int = Query(default=20, ge=1, le=100)):
    sql = text("""
    SELECT
        mp.client_id,
        p.full_name,
        p.phone,
        mp.snapshot_date,
        mp.churn_score,
        mp.return_30d_score,
        mp.recommended_segment,
        mp.recommended_offer_type,
        mp.offer_title,
        mp.why_now,
        mp.priority,
        mp.next_best_master_name,
        mp.next_best_service_name,
        mp.offer_model_score,
        mp.pair_model_score,
        mp.overall_confidence,
        mp.recommendation_mode,
        mp.best_contact_hour,
        mp.message_preview,
        mp.updated_at
    FROM ml_predictions mp
    LEFT JOIN profiles p ON p.user_id = mp.client_id
    ORDER BY
        CASE mp.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        mp.churn_score DESC,
        mp.return_30d_score ASC,
        mp.updated_at DESC
    LIMIT :limit
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"limit": limit}).mappings().all()
    return [dict(r) for r in rows]


@app.get("/recommendations/segments/summary")
def segments_summary():
    sql = text("""
    SELECT
        recommended_segment,
        priority,
        COUNT(*) AS cnt,
        ROUND(AVG(churn_score)::numeric, 4) AS avg_churn_score,
        ROUND(AVG(return_30d_score)::numeric, 4) AS avg_return_30d_score
    FROM ml_predictions
    GROUP BY recommended_segment, priority
    ORDER BY recommended_segment, priority
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql).mappings().all()
    return [dict(r) for r in rows]


@app.get("/recommendations/client/{client_id}")
def recommendation_by_client(client_id: str):
    sql = text("""
    SELECT
        mp.client_id,
        p.full_name,
        p.phone,
        p.birth_date,
        mp.snapshot_date,
        mp.churn_score,
        mp.return_30d_score,
        mp.favorite_master_id,
        fm.name AS favorite_master_name,
        mp.favorite_service_id,
        fs.name AS favorite_service_name,
        mp.recommended_segment,
        mp.recommended_offer_type,
        mp.recommended_benefit,
        mp.offer_title,
        mp.offer_reason,
        mp.why_now,
        mp.priority,
        mp.next_best_master_id,
        mp.next_best_master_name,
        mp.next_best_service_id,
        mp.next_best_service_name,
        mp.master_service_confidence,
        mp.master_service_reason,
        mp.offer_model_score,
        mp.pair_model_score,
        mp.overall_confidence,
        mp.recommendation_mode,
        mp.best_contact_hour,
        mp.message_preview,
        mp.raw_payload,
        mp.created_at,
        mp.updated_at
    FROM ml_predictions mp
    LEFT JOIN profiles p ON p.user_id = mp.client_id
    LEFT JOIN masters fm ON fm.id = mp.favorite_master_id
    LEFT JOIN services fs ON fs.id = mp.favorite_service_id
    WHERE mp.client_id = CAST(:client_id AS uuid)
    ORDER BY mp.snapshot_date DESC, mp.updated_at DESC
    LIMIT 1
    """)
    with engine.connect() as conn:
        row = conn.execute(sql, {"client_id": client_id}).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Recommendation not found for client")

    return dict(row)


@app.get("/recommendations/client/{client_id}/history")
def recommendation_history(client_id: str, limit: int = Query(default=30, ge=1, le=100)):
    sql = text("""
    SELECT
        mp.client_id,
        mp.snapshot_date,
        mp.churn_score,
        mp.return_30d_score,
        mp.recommended_segment,
        mp.recommended_offer_type,
        mp.offer_title,
        mp.why_now,
        mp.priority,
        mp.next_best_master_name,
        mp.next_best_service_name,
        mp.offer_model_score,
        mp.pair_model_score,
        mp.overall_confidence,
        mp.recommendation_mode,
        mp.message_preview,
        mp.updated_at
    FROM ml_predictions mp
    WHERE mp.client_id = CAST(:client_id AS uuid)
    ORDER BY mp.snapshot_date DESC, mp.updated_at DESC
    LIMIT :limit
    """)
    with engine.connect() as conn:
        rows = conn.execute(sql, {"client_id": client_id, "limit": limit}).mappings().all()

    return [dict(r) for r in rows]
