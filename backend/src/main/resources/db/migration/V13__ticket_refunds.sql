-- Cancelled tickets cannot be transferred. Keep the beneficiary and amount on
-- the ticket, even when a single order now has several different owners.
ALTER TABLE tickets
    ADD COLUMN refund_amount DECIMAL(10,2) NULL,
    ADD COLUMN refunded_at DATETIME NULL,
    ADD CONSTRAINT chk_ticket_refund CHECK (
        (refund_amount IS NULL AND refunded_at IS NULL) OR
        (refund_amount IS NOT NULL AND refunded_at IS NOT NULL
            AND status = 'CANCELLED' AND refund_amount = price_paid)
    );

-- Only the refunded portion of the primary purchase belongs to the order.
ALTER TABLE orders
    ADD COLUMN refund_amount DECIMAL(10,2) NULL,
    ADD CONSTRAINT chk_order_refund_amount CHECK (
        refund_amount IS NULL OR (status = 'CANCELLED' AND refund_amount BETWEEN 0 AND total_amount)
    );

UPDATE orders SET refund_amount = total_amount WHERE payment_status = 'REFUNDED';
UPDATE tickets t JOIN orders o ON o.id = t.order_id
SET t.refund_amount = t.price_paid, t.refunded_at = o.refunded_at
WHERE o.payment_status = 'REFUNDED' AND t.status = 'CANCELLED' AND t.owner_id = o.user_id;
