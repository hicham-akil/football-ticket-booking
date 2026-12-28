ALTER TABLE zones ADD COLUMN category VARCHAR(12) NOT NULL DEFAULT 'STANDARD',
    ADD CONSTRAINT chk_zone_category CHECK (category IN ('STANDARD','PREMIUM','VIP'));

CREATE TABLE match_zone_prices (
    match_id INT NOT NULL,
    zone_id INT NOT NULL,
    automatic_price DECIMAL(10,2) NULL,
    manual_price DECIMAL(10,2) NULL,
    revision CHAR(36) NOT NULL,
    PRIMARY KEY (match_id, zone_id),
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    FOREIGN KEY (zone_id) REFERENCES zones(id) ON DELETE CASCADE,
    CHECK (automatic_price >= 0),
    CHECK (manual_price >= 0),
    CHECK (automatic_price IS NOT NULL OR manual_price IS NOT NULL)
);

-- Existing offers were explicitly set by administrators. Preserve the original inventory.
INSERT INTO match_zone_prices (match_id, zone_id, manual_price, revision)
SELECT match_id, zone_id, MIN(price), UUID() FROM seats GROUP BY match_id, zone_id;

ALTER TABLE seats ADD COLUMN reserved_price DECIMAL(10,2) NULL,
    ADD CONSTRAINT chk_reserved_price CHECK (reserved_price >= 0);
UPDATE seats SET reserved_price = price WHERE status IN ('LOCKED','SOLD');
