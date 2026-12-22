package com.backend.resale.service;

import com.backend.common.exception.InvalidFieldException;
import com.backend.common.response.PagedResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.enums.PaymentStatus;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.entity.ResaleListing;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.resale.mapper.ResaleMapper;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.seat.repository.SeatRepository;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.repository.TicketStore;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ResaleService {

    private static final Duration RESERVATION_TTL = Duration.ofMinutes(10);

    private final ResaleListingRepository resaleListingRepository;
    private final TicketStore ticketStore;
    private final SeatRepository seatRepository;
    private final UserRepository userRepository;
    private final ResaleMapper resaleMapper;
    private final Clock clock;

    public PagedResponse<ResaleListingResponse> getActiveListings(ResaleListingStatus status,
                                                                Integer matchId,
                                                                BigDecimal minPrice,
                                                                BigDecimal maxPrice,
                                                                Pageable pageable) {
        Page<ResaleListing> page = resaleListingRepository
                .findActiveByFilters(status, matchId, minPrice, maxPrice, pageable);
        return PagedResponse.from(page.map(resaleMapper::toResponse));
    }

    public PagedResponse<ResaleListingResponse> getMyListings(Integer userId,
                                                            ResaleListingStatus status,
                                                            Integer matchId,
                                                            BigDecimal minPrice,
                                                            BigDecimal maxPrice,
                                                            Pageable pageable) {
        return PagedResponse.from(
                resaleListingRepository.findByUserInvolvementAndFilters(userId, status, matchId, minPrice, maxPrice, pageable)
                        .map(resaleMapper::toResponse));
    }

    public ResaleListingResponse getById(Integer id) {
        ResaleListing listing = resaleListingRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));
        return resaleMapper.toResponse(listing);
    }

    @Transactional
    public ResaleListingResponse createListing(Integer userId, CreateResaleListingRequest request) {
        Ticket ticket = ticketStore.findByIdForUpdate(request.ticketId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));

        if (!ticket.getOwner().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this ticket");
        }
        if (ticket.getStatus() != TicketStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only VALID tickets can be listed for resale");
        }

        var match = ticket.getSeat().getMatch();
        if (match.getStatus() != MatchStatus.SCHEDULED && match.getStatus() != MatchStatus.TIMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is not open for ticket resale");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot resell tickets after kickoff");
        }

        if (request.price().compareTo(ticket.getOriginalPrice()) > 0) {
            throw new InvalidFieldException("price", "Price cannot exceed the original ticket price.");
        }

        ticket.setStatus(TicketStatus.FOR_SALE);
        ticketStore.save(ticket);

        ResaleListing saved = resaleListingRepository.saveAndFlush(
                ResaleListing.create(ticket, ticket.getOwner(), request.price()));
        log.info("Resale listing created: id={}, ticketId={}, sellerId={}, price={}",
                saved.getId(), ticket.getId(), userId, request.price());
        return resaleMapper.toResponse(
                resaleListingRepository.findWithDetailsById(saved.getId()).orElse(saved));
    }

    @Transactional
    public ResaleListingResponse withdrawListing(Integer listingId, AuthenticatedUser currentUser) {
        ResaleListing listing = resaleListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));

        if (currentUser.role() != Role.ADMIN && !listing.getSeller().getId().equals(currentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        boolean expiredReservation = listing.getStatus() == ResaleListingStatus.RESERVED
                && listing.getReservedUntil() != null
                && !listing.getReservedUntil().isAfter(now);
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !expiredReservation) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only active resale listings can be withdrawn");
        }

        listing.setStatus(ResaleListingStatus.WITHDRAWN);
        listing.setBuyer(null);
        listing.setReservedUntil(null);
        resaleListingRepository.saveAndFlush(listing);

        Ticket ticket = listing.getTicket();
        ticket.setStatus(TicketStatus.VALID);
        ticketStore.save(ticket);

        log.info("Resale listing withdrawn: id={}", listingId);
        return resaleMapper.toResponse(
                resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
    }

    @Transactional
    public ResaleListingResponse reserveListing(Integer listingId, Integer buyerId) {
        ResaleListing listing = resaleListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));

        if (listing.getSeller().getId().equals(buyerId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot buy your own resale listing");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        boolean expiredReservation = listing.getStatus() == ResaleListingStatus.RESERVED
                && listing.getReservedUntil() != null
                && !listing.getReservedUntil().isAfter(now);
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !expiredReservation) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Resale listing is not available");
        }

        var match = listing.getTicket().getSeat().getMatch();
        if (!match.getKickoffAt().isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match kickoff has already passed");
        }

        long activeTickets = ticketStore.countActiveTicketsByOwnerAndMatch(buyerId, match.getId());
        long activeLocks = seatRepository.countActiveLocksByUserAndMatch(buyerId, match.getId(), now);
        if (activeTickets + activeLocks + 1 > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Exceeds maximum of " + match.getMaxTicketsPerUser() + " tickets per user for this match");
        }

        User buyer = userRepository.findById(buyerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        listing.setStatus(ResaleListingStatus.RESERVED);
        listing.setBuyer(buyer);
        listing.setReservedUntil(now.plus(RESERVATION_TTL));
        resaleListingRepository.saveAndFlush(listing);

        log.info("Resale listing reserved: id={}, buyerId={}", listingId, buyerId);
        return resaleMapper.toResponse(
                resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
    }

    @Transactional
    public ResaleListingResponse payListing(Integer listingId, Integer buyerId, PaymentRequest request) {
        ResaleListing listing = resaleListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));

        String reference = request.paymentReference().trim();
        if (listing.getStatus() == ResaleListingStatus.SOLD) {
            if (listing.getBuyer() != null && listing.getBuyer().getId().equals(buyerId)
                    && reference.equals(listing.getPaymentReference())) {
                return resaleMapper.toResponse(
                        resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Resale listing is already sold");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (listing.getStatus() != ResaleListingStatus.RESERVED
                || listing.getBuyer() == null
                || !listing.getBuyer().getId().equals(buyerId)
                || listing.getReservedUntil() == null
                || !listing.getReservedUntil().isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Resale listing must be actively reserved by you before payment");
        }

        resaleListingRepository.findByPaymentReference(reference)
                .filter(existing -> !existing.getId().equals(listingId))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment reference already used");
                });

        if (!request.accepted()) {
            listing.setPaymentStatus(PaymentStatus.DECLINED);
            listing.setPaymentReference(reference);
            resaleListingRepository.saveAndFlush(listing);
            return resaleMapper.toResponse(
                    resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
        }

        Ticket ticket = listing.getTicket();
        String oldQrToken = ticket.getQrToken();
        String newQrToken = UUID.randomUUID().toString();

        listing.setStatus(ResaleListingStatus.SOLD);
        listing.setReservedUntil(null);
        listing.setPaymentStatus(PaymentStatus.ACCEPTED);
        listing.setPaymentReference(reference);
        listing.setPaidAt(now);
        listing.setTransferredAt(now);
        listing.setOldQrToken(oldQrToken);
        listing.setNewQrToken(newQrToken);
        resaleListingRepository.saveAndFlush(listing);

        ticket.setOwner(listing.getBuyer());
        ticket.setQrToken(newQrToken);
        ticket.setStatus(TicketStatus.VALID);
        ticketStore.save(ticket);

        log.info("Resale listing sold & ticket transferred: listingId={}, ticketId={}, buyerId={}",
                listingId, ticket.getId(), buyerId);
        return resaleMapper.toResponse(
                resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void releaseExpiredReservations() {
        int released = resaleListingRepository.releaseExpiredReservations(LocalDateTime.now(clock));
        if (released > 0) {
            log.info("Released {} expired resale reservations", released);
        }
    }
}
