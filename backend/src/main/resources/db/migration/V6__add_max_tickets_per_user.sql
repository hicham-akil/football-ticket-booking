ALTER TABLE matches
ADD COLUMN max_tickets_per_user INT NOT NULL DEFAULT 4;

ALTER TABLE matches
ADD CONSTRAINT chk_matches_max_tickets_per_user
CHECK (max_tickets_per_user BETWEEN 1 AND 10);
