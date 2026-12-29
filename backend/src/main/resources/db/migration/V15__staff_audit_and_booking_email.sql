CREATE TABLE staff_audit (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor_id INT NOT NULL,
    actor_role VARCHAR(20) NOT NULL,
    method VARCHAR(10) NOT NULL,
    target VARCHAR(160) NOT NULL,
    http_status INT NOT NULL,
    INDEX idx_audit_actor (actor_id, occurred_at)
);

CREATE TABLE booking_email (
    reference VARCHAR(80) PRIMARY KEY,
    recipient VARCHAR(320),
    summary TEXT,
    attempts INT NOT NULL DEFAULT 0,
    due_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at DATETIME,
    INDEX idx_email_due (sent_at, due_at)
);
