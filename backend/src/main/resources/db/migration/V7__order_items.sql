-- One order = one match
ALTER TABLE orders
    ADD COLUMN match_id INT NOT NULL AFTER user_id,
    ADD CONSTRAINT fk_orders_match FOREIGN KEY (match_id) REFERENCES matches (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT;

-- The seats an order was created for, with the price frozen at order time
CREATE TABLE order_items
(
    id       INT            NOT NULL AUTO_INCREMENT,
    order_id INT            NOT NULL,
    seat_id  INT            NOT NULL,
    price    DECIMAL(10, 2) NOT NULL,
    CONSTRAINT pk_order_items PRIMARY KEY (id),
    CONSTRAINT uq_order_items_order_seat UNIQUE (order_id, seat_id),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_order_items_seat FOREIGN KEY (seat_id) REFERENCES seats (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_order_items_price CHECK (price >= 0)
) ENGINE=InnoDB;

-- Derived from tickets.status (VALID = active QR), so it can never disagree
ALTER TABLE tickets DROP COLUMN qr_active;