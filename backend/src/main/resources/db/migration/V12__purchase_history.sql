ALTER TABLE orders MODIFY status ENUM('PENDING','PAID','CANCELLED','EXPIRED') NOT NULL DEFAULT 'PENDING';

-- The QR issued by the last completed transfer identifies the current purchase,
-- including repeat transfers to a previous owner. Never use a pending offer.
ALTER TABLE tickets ADD COLUMN price_paid DECIMAL(10,2) NULL;
UPDATE tickets t
SET t.price_paid = COALESCE((
    SELECT r.price FROM resale_listings r
    WHERE r.ticket_id = t.id AND r.buyer_id = t.owner_id AND r.status = 'SOLD'
    ORDER BY (r.new_qr_token = t.qr_token) DESC, r.transferred_at DESC, r.id DESC LIMIT 1
), t.original_price);
ALTER TABLE tickets MODIFY price_paid DECIMAL(10,2) NOT NULL,
    ADD CONSTRAINT chk_ticket_paid_amount CHECK (price_paid >= 0);

-- Keep attempt keys after a decline, hold expiry, retry or refund.
CREATE TABLE payment_attempts (
    channel VARCHAR(10) NOT NULL,
    payment_reference VARCHAR(40) NOT NULL,
    target_id INT NOT NULL,
    buyer_id INT NULL,
    amount DECIMAL(10,2) NOT NULL,
    accepted BOOLEAN NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (channel, payment_reference),
    CONSTRAINT chk_attempt_amount CHECK (amount >= 0)
);
INSERT INTO payment_attempts (channel, payment_reference, target_id, buyer_id, amount, accepted, recorded_at)
SELECT 'ORDER', payment_reference, id, user_id, total_amount, paid_at IS NOT NULL, COALESCE(paid_at, updated_at)
FROM orders WHERE payment_reference IS NOT NULL;
INSERT INTO payment_attempts (channel, payment_reference, target_id, buyer_id, amount, accepted, recorded_at)
SELECT 'RESALE', payment_reference, id, buyer_id, price, status = 'SOLD', COALESCE(paid_at, updated_at)
FROM resale_listings WHERE payment_reference IS NOT NULL AND buyer_id IS NOT NULL AND status = 'SOLD';
INSERT INTO payment_attempts (channel, payment_reference, target_id, buyer_id, amount, accepted, recorded_at)
SELECT 'RESALE', payment_reference, id, NULL, price, FALSE, updated_at
FROM resale_listings WHERE payment_reference IS NOT NULL AND payment_status = 'DECLINED';
-- A legacy decline may belong to an earlier holder. Do not attribute it to a new buyer.
