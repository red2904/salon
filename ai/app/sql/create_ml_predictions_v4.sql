CREATE TABLE IF NOT EXISTS ml_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    churn_score DOUBLE PRECISION NOT NULL,
    return_30d_score DOUBLE PRECISION NOT NULL,
    favorite_master_id UUID NULL REFERENCES masters(id) ON DELETE SET NULL,
    favorite_service_id UUID NULL REFERENCES services(id) ON DELETE SET NULL,
    recommended_segment TEXT NOT NULL,
    recommended_offer_type TEXT NOT NULL,
    recommended_benefit TEXT NOT NULL,
    offer_title TEXT NULL,
    offer_reason TEXT NULL,
    why_now TEXT NULL,
    priority TEXT NULL,
    next_best_master_id UUID NULL REFERENCES masters(id) ON DELETE SET NULL,
    next_best_service_id UUID NULL REFERENCES services(id) ON DELETE SET NULL,
    next_best_master_name TEXT NULL,
    next_best_service_name TEXT NULL,
    master_service_confidence DOUBLE PRECISION NULL,
    master_service_reason TEXT NULL,
    offer_model_score DOUBLE PRECISION NULL,
    pair_model_score DOUBLE PRECISION NULL,
    overall_confidence DOUBLE PRECISION NULL,
    recommendation_mode TEXT NULL,
    best_contact_hour INT NOT NULL,
    message_preview TEXT NULL,
    raw_payload JSONB NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (client_id, snapshot_date)
);

ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS offer_title TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS offer_reason TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS why_now TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS priority TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS next_best_master_name TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS next_best_service_name TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS master_service_confidence DOUBLE PRECISION NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS master_service_reason TEXT NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS offer_model_score DOUBLE PRECISION NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS pair_model_score DOUBLE PRECISION NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS overall_confidence DOUBLE PRECISION NULL;
ALTER TABLE ml_predictions ADD COLUMN IF NOT EXISTS recommendation_mode TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_ml_predictions_client_id ON ml_predictions(client_id);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_snapshot_date ON ml_predictions(snapshot_date);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_churn_score ON ml_predictions(churn_score DESC);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_overall_confidence ON ml_predictions(overall_confidence DESC);
