package com.backend.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.ResaleListing;
import com.backend.enums.ListingStatus;

public interface ResaleListingRepository extends JpaRepository<ResaleListing, Integer> {
    List<ResaleListing> findByStatus(ListingStatus status);
}