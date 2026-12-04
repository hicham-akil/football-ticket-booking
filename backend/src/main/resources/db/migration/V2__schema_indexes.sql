-- ---------------------------------------------------------------------
-- Additional indexes
-- ---------------------------------------------------------------------
CREATE INDEX idx_matches_competition_season ON matches (competition_id, season);
CREATE INDEX idx_matches_kickoff_at ON matches (kickoff_at);
CREATE INDEX idx_matches_status_kickoff_at ON matches (status, kickoff_at);
CREATE INDEX idx_matches_published_kickoff_at ON matches (is_published, kickoff_at);
CREATE INDEX idx_seats_match_status ON seats (match_id, status);
CREATE INDEX idx_seats_status_lock_expires_at ON seats (status, lock_expires_at);
CREATE INDEX idx_orders_status_ordered_at ON orders (status, ordered_at);
CREATE INDEX idx_resale_listings_status ON resale_listings (status);
CREATE INDEX idx_resale_listings_status_reserved_until ON resale_listings (status, reserved_until);