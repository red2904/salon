from __future__ import annotations

import json

from app.models.train_offer_model import train_offer_model
from app.models.train_pair_ranker import train_pair_ranker
from app.models.train_return_30d import train_model


if __name__ == "__main__":
    payload = {
        "return_30d": train_model(),
        "offer_recommender": train_offer_model(),
        "master_service_ranker": train_pair_ranker(),
    }
    print(json.dumps(payload, ensure_ascii=False, indent=2))
