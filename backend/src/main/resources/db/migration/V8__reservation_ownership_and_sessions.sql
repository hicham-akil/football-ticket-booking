ALTER TABLE users ADD COLUMN session_version INT NOT NULL DEFAULT 0;
ALTER TABLE orders
    ADD COLUMN request_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD CONSTRAINT uq_order_request UNIQUE (user_id, request_key);

ALTER TABLE seats
    ADD COLUMN pending_order_id INT NULL,
    ADD CONSTRAINT fk_pending_order FOREIGN KEY (pending_order_id) REFERENCES orders(id);

-- Only attribute legacy holds when one pending order matches the owner and renewal window.
UPDATE seats s JOIN (
    SELECT i.seat_id, MIN(o.id) AS order_id
    FROM order_items i JOIN orders o ON o.id = i.order_id
    JOIN seats held ON held.id = i.seat_id AND held.locked_by = o.user_id
    WHERE o.status = 'PENDING' AND held.status = 'LOCKED'
      AND ABS(TIMESTAMPDIFF(SECOND, o.ordered_at, held.lock_expires_at) - 900) <= 2
    GROUP BY i.seat_id HAVING COUNT(*) = 1
) prior ON prior.seat_id = s.id SET s.pending_order_id = prior.order_id;
