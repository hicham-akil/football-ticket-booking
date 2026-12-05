ALTER TABLE seats DROP CHECK chk_seats_lock;
ALTER TABLE seats ADD CONSTRAINT chk_seats_lock CHECK (
    (status = 'LOCKED' AND locked_by IS NOT NULL AND lock_expires_at IS NOT NULL)
        OR (status <> 'LOCKED' AND locked_by IS NULL AND lock_expires_at IS NULL)
    );

-- Orders: refund support (payment_status REFUNDED + refunded_at) and payment consistency.
ALTER TABLE orders
    MODIFY payment_status ENUM('NOT_ATTEMPTED','ACCEPTED','DECLINED','REFUNDED') NOT NULL DEFAULT 'NOT_ATTEMPTED',
    ADD COLUMN refunded_at DATETIME NULL AFTER cancelled_at;

ALTER TABLE orders
    -- a PAID order always has an accepted payment
    ADD CONSTRAINT chk_orders_paid CHECK (status <> 'PAID' OR payment_status = 'ACCEPTED'),
    -- any payment attempt (accepted or declined) has a gateway reference; no attempt has none
    ADD CONSTRAINT chk_orders_payment_reference CHECK ((payment_status = 'NOT_ATTEMPTED') = (payment_reference IS NULL)),
    -- paid_at is set when the money was received (accepted, later possibly refunded)
    ADD CONSTRAINT chk_orders_paid_at CHECK ((payment_status IN ('ACCEPTED','REFUNDED')) = (paid_at IS NOT NULL)),
    -- a refunded order is a cancelled order with a refund date
    ADD CONSTRAINT chk_orders_refund CHECK (
        (payment_status = 'REFUNDED') = (refunded_at IS NOT NULL)
        AND (payment_status <> 'REFUNDED' OR status = 'CANCELLED')
    );

-- Resale listings: state consistency.
ALTER TABLE resale_listings
    -- reserved <=> a reservation deadline exists
    ADD CONSTRAINT chk_resale_listings_reservation CHECK ((status = 'RESERVED') = (reserved_until IS NOT NULL)),
    -- reserved or sold needs a buyer; an ACTIVE listing has none
    ADD CONSTRAINT chk_resale_listings_buyer_status CHECK (
        (status IN ('RESERVED','SOLD') AND buyer_id IS NOT NULL)
        OR (status = 'ACTIVE' AND buyer_id IS NULL)
        OR status = 'WITHDRAWN'
    ),
    -- sold <=> transfer date exists
    ADD CONSTRAINT chk_resale_listings_transfer CHECK ((status = 'SOLD') = (transferred_at IS NOT NULL)),
    -- a sold listing is paid and has both QR tokens
    ADD CONSTRAINT chk_resale_listings_sold CHECK (
        status <> 'SOLD'
        OR (payment_status = 'ACCEPTED' AND old_qr_token IS NOT NULL AND new_qr_token IS NOT NULL)
    ),
    ADD CONSTRAINT chk_resale_listings_qr CHECK (
        (old_qr_token IS NULL) = (new_qr_token IS NULL)
        AND (old_qr_token IS NULL OR old_qr_token <> new_qr_token)
    ),
    ADD CONSTRAINT chk_resale_listings_payment_reference CHECK ((payment_status = 'NOT_ATTEMPTED') = (payment_reference IS NULL)),
    ADD CONSTRAINT chk_resale_listings_paid_at CHECK ((payment_status = 'ACCEPTED') = (paid_at IS NOT NULL));

-- Recognise a scan of a QR code that was replaced by a resale.
CREATE INDEX idx_resale_listings_old_qr_token ON resale_listings (old_qr_token);

-- idx_resale_listings_status is redundant: idx_resale_listings_status_reserved_until starts with status.
DROP INDEX idx_resale_listings_status ON resale_listings;