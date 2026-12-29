ALTER TABLE matches ADD COLUMN sales_paused BOOLEAN NOT NULL DEFAULT FALSE;

-- A separate ID keeps simultaneous reservations distinct even at DATETIME precision.
ALTER TABLE seats ADD COLUMN hold_id CHAR(36) NULL,
    ADD INDEX idx_seat_hold (hold_id);
