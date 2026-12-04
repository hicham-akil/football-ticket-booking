-- ---------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------
CREATE TABLE users
(
    id            INT          NOT NULL AUTO_INCREMENT,
    last_name     VARCHAR(60)  NOT NULL,
    first_name    VARCHAR(60)  NOT NULL,
    email         VARCHAR(120) NOT NULL,
    phone         VARCHAR(16) NULL,      -- E.164 format, e.g. +212612345678 (normalize in the app)
    password_hash VARCHAR(255) NOT NULL, -- Argon2/bcrypt: 255 to be safe
    role          ENUM('SUPPORTER','ADMIN','MANAGEMENT') NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_phone CHECK (phone IS NULL OR phone REGEXP '^\\+[1-9][0-9]{1,14}$'
)
    ) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Stadiums and zones
-- ---------------------------------------------------------------------
CREATE TABLE stadiums
(
    id         INT          NOT NULL AUTO_INCREMENT,
    name       VARCHAR(100) NOT NULL,
    city       VARCHAR(60) NULL,      -- NULL until an admin completes it
    country    VARCHAR(60)  NOT NULL, -- from team.area.name
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_stadiums PRIMARY KEY (id),
    CONSTRAINT uq_stadiums_country_name UNIQUE (country, name)
) ENGINE=InnoDB;

CREATE TABLE zones
(
    id            INT         NOT NULL AUTO_INCREMENT,
    stadium_id    INT         NOT NULL,
    name          VARCHAR(40) NOT NULL,
    row_count     INT         NOT NULL,
    seats_per_row INT         NOT NULL,
    CONSTRAINT pk_zones PRIMARY KEY (id),
    CONSTRAINT uq_zones_stadium_name UNIQUE (stadium_id, name),
    CONSTRAINT fk_zones_stadium FOREIGN KEY (stadium_id) REFERENCES stadiums (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_zones_dimensions CHECK (row_count > 0 AND seats_per_row > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- football-data.org reference data: competitions, teams
-- ---------------------------------------------------------------------
CREATE TABLE competitions
(
    id      INT         NOT NULL AUTO_INCREMENT,
    code    VARCHAR(10) NOT NULL, -- PL, PD, BL1, SA, FL1 (sync key)
    name    VARCHAR(80) NOT NULL,
    country VARCHAR(60) NOT NULL,
    CONSTRAINT pk_competitions PRIMARY KEY (id),
    CONSTRAINT uq_competitions_code UNIQUE (code),
    CONSTRAINT uq_competitions_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE teams
(
    id         INT         NOT NULL AUTO_INCREMENT,
    api_id     INT         NOT NULL, -- team.id (sync key)
    name       VARCHAR(80) NOT NULL,
    short_name VARCHAR(50) NULL,
    tla        VARCHAR(5) NULL,
    crest_url  VARCHAR(255) NULL,
    venue_name VARCHAR(120) NULL,    -- raw "venue" from the API
    stadium_id INT NULL,             -- NULL = not mapped to a stadium yet
    created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_teams PRIMARY KEY (id),
    CONSTRAINT uq_teams_api_id UNIQUE (api_id),
    CONSTRAINT fk_teams_stadium FOREIGN KEY (stadium_id) REFERENCES stadiums (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Matches (synced from /competitions/{code}/matches)
-- ---------------------------------------------------------------------
CREATE TABLE matches
(
    id               INT      NOT NULL AUTO_INCREMENT,
    api_id           INT      NOT NULL,               -- match.id (sync key)
    competition_id   INT      NOT NULL,
    season           INT      NOT NULL,               -- start year: 2026 = 2026/27
    matchday         INT NULL,
    home_team_id     INT      NOT NULL,
    away_team_id     INT      NOT NULL,
    stadium_id       INT NULL,                        -- home team's stadium; NULL = unknown
    kickoff_at       DATETIME NOT NULL,               -- utcDate, stored in UTC
    status           ENUM('SCHEDULED','TIMED','IN_PLAY','PAUSED','EXTRA_TIME','PENALTY_SHOOTOUT',
              'FINISHED','SUSPENDED','POSTPONED','CANCELLED','AWARDED') NOT NULL DEFAULT 'SCHEDULED',
    api_last_updated DATETIME NULL,                   -- lastUpdated: skip unchanged rows during sync
    is_published     BOOLEAN  NOT NULL DEFAULT FALSE, -- never overwritten by the sync
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_matches PRIMARY KEY (id),
    CONSTRAINT uq_matches_api_id UNIQUE (api_id),
    CONSTRAINT fk_matches_competition FOREIGN KEY (competition_id) REFERENCES competitions (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_matches_home_team FOREIGN KEY (home_team_id) REFERENCES teams (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_matches_away_team FOREIGN KEY (away_team_id) REFERENCES teams (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_matches_stadium FOREIGN KEY (stadium_id) REFERENCES stadiums (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_matches_teams CHECK (home_team_id <> away_team_id),
    CONSTRAINT chk_matches_published_stadium CHECK (is_published = FALSE OR stadium_id IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Seats
-- ---------------------------------------------------------------------
CREATE TABLE seats
(
    id              INT            NOT NULL AUTO_INCREMENT,
    match_id        INT            NOT NULL,
    zone_id         INT            NOT NULL,
    seat_row        INT            NOT NULL, -- ROW is a reserved word in MySQL 8
    seat_number     INT            NOT NULL,
    price           DECIMAL(10, 2) NOT NULL,
    status          ENUM('AVAILABLE','LOCKED','SOLD') NOT NULL DEFAULT 'AVAILABLE',
    locked_by       INT NULL,
    lock_expires_at DATETIME NULL,
    CONSTRAINT pk_seats PRIMARY KEY (id),
    CONSTRAINT uq_seats_position UNIQUE (match_id, zone_id, seat_row, seat_number),
    CONSTRAINT fk_seats_match FOREIGN KEY (match_id) REFERENCES matches (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_seats_zone FOREIGN KEY (zone_id) REFERENCES zones (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_seats_locked_by FOREIGN KEY (locked_by) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_seats_position CHECK (seat_row > 0 AND seat_number > 0),
    CONSTRAINT chk_seats_price CHECK (price >= 0),
    CONSTRAINT chk_seats_lock CHECK ((locked_by IS NULL) = (lock_expires_at IS NULL))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Orders and tickets
-- ---------------------------------------------------------------------
CREATE TABLE orders
(
    id                INT            NOT NULL AUTO_INCREMENT,
    user_id           INT            NOT NULL,
    status            ENUM('PENDING','PAID','CANCELLED') NOT NULL DEFAULT 'PENDING',
    total_amount      DECIMAL(10, 2) NOT NULL,
    payment_status    ENUM('NOT_ATTEMPTED','ACCEPTED','DECLINED') NOT NULL DEFAULT 'NOT_ATTEMPTED',
    payment_reference VARCHAR(40) NULL, -- gateway reference (idempotency)
    ordered_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at           DATETIME NULL,
    cancelled_at      DATETIME NULL,
    updated_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_orders PRIMARY KEY (id),
    CONSTRAINT uq_orders_payment_reference UNIQUE (payment_reference),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_orders_total CHECK (total_amount >= 0),
    CONSTRAINT chk_orders_cancellation CHECK (cancelled_at IS NULL OR status = 'CANCELLED')
) ENGINE=InnoDB;

CREATE TABLE tickets
(
    id             INT                                            NOT NULL AUTO_INCREMENT,
    order_id       INT                                            NOT NULL,
    seat_id        INT                                            NOT NULL,
    owner_id       INT                                            NOT NULL,
    original_price DECIMAL(10, 2)                                 NOT NULL,
    status         ENUM('VALID','FOR_SALE','CANCELLED','USED') NOT NULL DEFAULT 'VALID',
    qr_token       CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, -- UUID from a secure generator
    qr_active      BOOLEAN                                        NOT NULL DEFAULT TRUE,
    active_seat_id INT GENERATED ALWAYS AS (CASE WHEN status = 'CANCELLED' THEN NULL ELSE seat_id END) STORED,
    created_at     DATETIME                                       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME                                       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_tickets PRIMARY KEY (id),
    CONSTRAINT uq_tickets_qr_token UNIQUE (qr_token),
    CONSTRAINT uq_tickets_active_seat UNIQUE (active_seat_id),
    CONSTRAINT fk_tickets_order FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_tickets_seat FOREIGN KEY (seat_id) REFERENCES seats (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_tickets_owner FOREIGN KEY (owner_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_tickets_original_price CHECK (original_price >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Resale
-- ---------------------------------------------------------------------
CREATE TABLE resale_listings
(
    id                INT            NOT NULL AUTO_INCREMENT,
    ticket_id         INT            NOT NULL,
    seller_id         INT            NOT NULL,
    buyer_id          INT NULL,
    price             DECIMAL(10, 2) NOT NULL,
    status            ENUM('ACTIVE','RESERVED','SOLD','WITHDRAWN') NOT NULL DEFAULT 'ACTIVE',
    reserved_until    DATETIME NULL,
    payment_status    ENUM('NOT_ATTEMPTED','ACCEPTED','DECLINED') NOT NULL DEFAULT 'NOT_ATTEMPTED',
    payment_reference VARCHAR(40) NULL,
    paid_at           DATETIME NULL,
    transferred_at    DATETIME NULL,
    old_qr_token      CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    new_qr_token      CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    open_ticket_id    INT GENERATED ALWAYS AS (CASE WHEN status IN ('ACTIVE', 'RESERVED') THEN ticket_id ELSE NULL END) STORED,
    created_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_resale_listings PRIMARY KEY (id),
    CONSTRAINT uq_resale_listings_open_ticket UNIQUE (open_ticket_id),
    CONSTRAINT uq_resale_listings_payment_reference UNIQUE (payment_reference),
    CONSTRAINT fk_resale_listings_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_resale_listings_seller FOREIGN KEY (seller_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_resale_listings_buyer FOREIGN KEY (buyer_id) REFERENCES users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_resale_listings_price CHECK (price > 0),
    CONSTRAINT chk_resale_listings_buyer_seller CHECK (buyer_id IS NULL OR buyer_id <> seller_id)
) ENGINE=InnoDB;