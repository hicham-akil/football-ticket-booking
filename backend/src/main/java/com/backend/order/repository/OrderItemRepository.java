package com.backend.order.repository;

import com.backend.order.entity.OrderItem;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Integer> {

    @org.springframework.data.jpa.repository.Query("select i.seat.id from OrderItem i where i.order.id = ?1 order by i.seat.id")
    List<Integer> seatIds(Integer orderId);

    @EntityGraph(attributePaths = {"seat", "seat.zone"})
    List<OrderItem> findByOrderId(Integer orderId);

    @EntityGraph(attributePaths = {"seat", "seat.zone"})
    List<OrderItem> findByOrderIdIn(List<Integer> ids);
}
