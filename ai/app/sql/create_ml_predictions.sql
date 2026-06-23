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
    next_best_master_id UUID NULL REFERENCES masters(id) ON DELETE SET NULL,
    next_best_service_id UUID NULL REFERENCES services(id) ON DELETE SET NULL,
    best_contact_hour INT NOT NULL,
    message_preview TEXT NULL,
    raw_payload JSONB NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (client_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_ml_predictions_client_id ON ml_predictions(client_id);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_snapshot_date ON ml_predictions(snapshot_date);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_churn_score ON ml_predictions(churn_score DESC);
