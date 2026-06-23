from __future__ import annotations

import json
import re
from typing import Any

import httpx

from app.core.config import settings
from app.recommenders.offer_policy import build_message_preview


def _template_body(ctx: dict[str, Any]) -> str:
    row = {
        "full_name": ctx.get("full_name"),
        "offer_type": ctx.get("recommended_offer_type") or "priority_slot",
        "next_best_service_name": ctx.get("next_best_service_name"),
        "next_best_master_name": ctx.get("next_best_master_name"),
        "favorite_service_name": ctx.get("favorite_service_name"),
        "favorite_master_name": ctx.get("favorite_master_name"),
        "master_service_confidence": float(ctx.get("master_service_confidence") or 0.5),
    }
    return build_message_preview(row).strip()


def build_template_offer_message(
    *,
    full_name: str | None,
    recommended_segment: str | None,
    recommended_offer_type: str | None,
    offer_title: str | None,
    why_now: str | None,
    next_best_master_name: str | None,
    next_best_service_name: str | None,
    favorite_master_name: str | None,
    favorite_service_name: str | None,
    master_service_confidence: float | None,
    booking_url: str,
) -> str:
    ctx = {
        "full_name": full_name,
        "recommended_offer_type": recommended_offer_type,
        "next_best_service_name": next_best_service_name,
        "next_best_master_name": next_best_master_name,
        "favorite_service_name": favorite_service_name,
        "favorite_master_name": favorite_master_name,
        "master_service_confidence": master_service_confidence,
    }
    body = _template_body(ctx)
    book = booking_url.strip()
    if book and book not in body:
        body = f"{body}\n\nЗаписаться: {book}"
    return body


def _extract_chat_text(data: dict[str, Any]) -> str:
    choices = data.get("choices") or []
    if not choices:
        return ""
    msg = choices[0].get("message") or {}
    content = msg.get("content")
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text", "")))
        return "".join(parts).strip()
    return ""


def _strip_markdown_fence(text: str) -> str:
    text = text.strip()
    m = re.match(r"^```(?:\w*)?\s*(.*?)\s*```$", text, re.DOTALL)
    return m.group(1).strip() if m else text


def generate_offer_message_llm(
    *,
    full_name: str | None,
    recommended_segment: str | None,
    recommended_offer_type: str | None,
    offer_title: str | None,
    why_now: str | None,
    next_best_master_name: str | None,
    next_best_service_name: str | None,
    favorite_master_name: str | None,
    favorite_service_name: str | None,
    master_service_confidence: float | None,
    message_preview: str | None,
    booking_url: str,
) -> tuple[str, str]:
    """
    Returns (message_text, source) where source is 'llm' or 'template'.
    """
    template = build_template_offer_message(
        full_name=full_name,
        recommended_segment=recommended_segment,
        recommended_offer_type=recommended_offer_type,
        offer_title=offer_title,
        why_now=why_now,
        next_best_master_name=next_best_master_name,
        next_best_service_name=next_best_service_name,
        favorite_master_name=favorite_master_name,
        favorite_service_name=favorite_service_name,
        master_service_confidence=master_service_confidence,
        booking_url=booking_url,
    )

    if not settings.llm_enabled or not settings.llm_api_key.strip():
        return template, "template"

    base = settings.llm_base_url.rstrip("/")
    url = f"{base}/chat/completions"

    facts = {
        "client_name_or_address": full_name or "не указано",
        "segment": recommended_segment,
        "offer_type": recommended_offer_type,
        "offer_title": offer_title,
        "why_now": why_now,
        "suggested_master": next_best_master_name,
        "suggested_service": next_best_service_name,
        "favorite_master": favorite_master_name,
        "favorite_service": favorite_service_name,
        "draft_from_ml": message_preview,
        "booking_url": booking_url.strip(),
    }
    user_content = (
        "Сконструируй одно персональное сообщение для Telegram клиенту салона красоты.\n"
        "Используй только факты ниже; не выдумывай скидки и акции, которых нет в данных.\n"
        "Тон: дружелюбно, уважительно, по-русски, без канцелярита. 2–5 коротких предложений.\n"
        "Обязательно естественно встрой точную ссылку для записи из поля booking_url (как есть, без изменений).\n"
        "Без хэштегов, без markdown, без подписи от имени бота.\n\n"
        f"Данные (JSON):\n{json.dumps(facts, ensure_ascii=False, indent=2)}"
    )

    payload = {
        "model": settings.llm_model,
        "temperature": 0.65,
        "max_tokens": 400,
        "messages": [
            {
                "role": "system",
                "content": (
                    "Ты помощник администратора салона красоты. Пишешь короткие персональные приглашения к записи."
                ),
            },
            {"role": "user", "content": user_content},
        ],
    }

    headers = {
        "Authorization": f"Bearer {settings.llm_api_key.strip()}",
        "Content-Type": "application/json",
    }

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            response = client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            data = response.json()
    except Exception:
        return template, "template"

    text = _strip_markdown_fence(_extract_chat_text(data))
    if not text:
        return template, "template"

    book = booking_url.strip()
    if book and book not in text:
        text = f"{text}\n\nЗаписаться: {book}"

    return text, "llm"
