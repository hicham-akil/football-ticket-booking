-- ---------------------------------------------------------------------
-- A seat's zone must belong to the match's stadium, and the match must
-- have a stadium (a NULL comparison would otherwise pass silently).
-- Cannot be expressed as a plain constraint.
-- ---------------------------------------------------------------------
DELIMITER $$

CREATE TRIGGER trg_seats_zone_stadium_ins BEFORE INSERT ON seats
    FOR EACH ROW
BEGIN
    IF NOT COALESCE((SELECT stadium_id FROM zones WHERE id = NEW.zone_id)
                        = (SELECT stadium_id FROM matches WHERE id = NEW.match_id), FALSE) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The match has no stadium, or the zone does not belong to it';
    END IF;
END$$

CREATE TRIGGER trg_seats_zone_stadium_upd BEFORE UPDATE ON seats
    FOR EACH ROW
BEGIN
    IF (OLD.zone_id <> NEW.zone_id OR OLD.match_id <> NEW.match_id)
        AND NOT COALESCE((SELECT stadium_id FROM zones WHERE id = NEW.zone_id)
                             = (SELECT stadium_id FROM matches WHERE id = NEW.match_id), FALSE) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The match has no stadium, or the zone does not belong to it';
    END IF;
END$$

CREATE TRIGGER trg_matches_stadium_locked BEFORE UPDATE ON matches
    FOR EACH ROW
BEGIN
    IF NOT (OLD.stadium_id <=> NEW.stadium_id)
        AND EXISTS (SELECT 1 FROM seats WHERE match_id = OLD.id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The stadium of a match cannot change once seats exist';
    END IF;
END$$

CREATE TRIGGER trg_zones_stadium_locked BEFORE UPDATE ON zones
    FOR EACH ROW
BEGIN
    IF OLD.stadium_id <> NEW.stadium_id
        AND EXISTS (SELECT 1 FROM seats WHERE zone_id = OLD.id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The stadium of a zone cannot change once seats exist';
    END IF;
END$$

DELIMITER ;