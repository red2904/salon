CREATE INDEX IF NOT EXISTS idx_ml_predictions_segment ON ml_predictions(recommended_segment);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_priority ON ml_predictions(priority);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_offer_type ON ml_predictions(recommended_offer_type);
