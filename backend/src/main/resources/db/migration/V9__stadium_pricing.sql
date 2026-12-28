-- Keep zone IDs as snapshots so edits/deletions invalidate the entire template.
CREATE TABLE stadium_pricing (
    stadium_id INT NOT NULL,
    revision CHAR(36) NOT NULL,
    ticket_limit INT NULL,
    zone_id INT NOT NULL,
    zone_name VARCHAR(40) NOT NULL,
    row_count INT NOT NULL,
    seats_per_row INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (stadium_id, zone_id),
    FOREIGN KEY (stadium_id) REFERENCES stadiums(id) ON DELETE CASCADE,
    CHECK (price >= 0),
    CHECK (ticket_limit BETWEEN 1 AND 10)
);