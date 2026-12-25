package com.backend.resale.service;

import com.backend.common.exception.InvalidFieldException;
import com.backend.common.response.PagedResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.enums.PaymentStatus;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.PersonalListing;
import com.backend.resale.dto.PublicListing;
import com.backend.resale.dto.ViewerListing;
import com.backend.resale.dto.ListingActions;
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
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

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
    private final com.backend.order.service.PaymentMode paymentMode;

    public PagedResponse<PublicListing> getActiveListings(ResaleListingStatus status,
                                                                Integer matchId,
                                                                BigDecimal minPrice,
                                                                BigDecimal maxPrice,
                                                                Pageable pageable) {
        Page<ResaleListing> page = resaleListingRepository
                .findActiveByFilters(status, matchId, minPrice, maxPrice, pageable);
        return PagedResponse.from(page.map(resaleMapper::toPublic));
    }

    public PagedResponse<PersonalListing> getMyListings(AuthenticatedUser user,
                                                            ResaleListingStatus status,
                                                            Integer matchId,
                                                            BigDecimal minPrice,
                                                            BigDecimal maxPrice,
                                                            Pageable pageable) {
        var page = resaleListingRepository.findByUserInvolvementAndFilters(
                user.id(), status, matchId, minPrice, maxPrice, pageable);
        var limits = matchesAtLimit(page, user);
        return PagedResponse.from(page.map(listing ->
                new PersonalListing(resaleMapper.toResponse(listing), actions(listing, user, limits))));
    }

    public PublicListing getById(Integer id) {
        return resaleMapper.toPublic(findListing(id));
    }

    private ResaleListing findListing(Integer id) {
        return resaleListingRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));
    }

    public PagedResponse<ViewerListing> getViewerListings(AuthenticatedUser user, ResaleListingStatus status,
                                                          Integer matchId, BigDecimal minPrice,
                                                          BigDecimal maxPrice, Pageable pageable) {
        var page = resaleListingRepository.findActiveByFilters(status, matchId, minPrice, maxPrice, pageable);
        var limits = matchesAtLimit(page, user);
        return PagedResponse.from(page.map(listing -> viewerListing(listing, user, limits)));
    }

    private Set<Integer> matchesAtLimit(Page<ResaleListing> page, AuthenticatedUser user) {
        var ids = page.stream().map(row -> row.getTicket().getSeat().getMatch().getId())
                .collect(Collectors.toSet());
        return ids.isEmpty() ? Set.of() : resaleListingRepository.matchesAtLimit(ids, user.id(), LocalDateTime.now(clock));
    }

    public ViewerListing getViewerListing(Integer id, AuthenticatedUser user) {
        var listing = findListing(id);
        var ids = Set.of(listing.getTicket().getSeat().getMatch().getId());
        return viewerListing(listing, user, resaleListingRepository.matchesAtLimit(ids, user.id(), LocalDateTime.now(clock)));
    }

    private ViewerListing viewerListing(ResaleListing listing, AuthenticatedUser user, Set<Integer> limits) {
        ListingActions actions = actions(listing, user, limits);
        return new ViewerListing(resaleMapper.toPublic(listing), actions,
                actions.isBuyer() ? listing.getReservedUntil() : null,
                actions.isBuyer() ? listing.getPaymentStatus() : null);
    }

    private ListingActions actions(ResaleListing listing, AuthenticatedUser user, Set<Integer> limits) {
        boolean seller = listing.getSeller().getId().equals(user.id());
        boolean buyer = listing.getBuyer() != null && listing.getBuyer().getId().equals(user.id());
        LocalDateTime now = LocalDateTime.now(clock);
        boolean available = listing.getStatus() == ResaleListingStatus.ACTIVE || expired(listing, now);
        // Inventory limits are rechecked under lock when reserving.
        var match = listing.getTicket().getSeat().getMatch();
        boolean reserve = !seller && available && transferable(listing, now) && !limits.contains(match.getId());
        boolean pay = buyer && transferable(listing, now) && listing.getStatus() == ResaleListingStatus.RESERVED
                && listing.getReservedUntil() != null && listing.getReservedUntil().isAfter(now);
        return new ListingActions(seller, buyer, reserve, pay, available && (seller || user.role() == Role.ADMIN));
    }

    private static boolean transferable(ResaleListing listing, LocalDateTime now) {
        Ticket ticket = listing.getTicket();
        var match = ticket.getSeat().getMatch();
        return ticket.getStatus() == TicketStatus.FOR_SALE
                && ticket.getOwner().getId().equals(listing.getSeller().getId())
                && match.isPublished() && match.getKickoffAt().isAfter(now)
                && (match.getStatus() == MatchStatus.SCHEDULED || match.getStatus() == MatchStatus.TIMED);
    }

    private static boolean expired(ResaleListing listing, LocalDateTime now) {
        return listing.getStatus() == ResaleListingStatus.RESERVED
                && listing.getReservedUntil() != null && !listing.getReservedUntil().isAfter(now);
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
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !expired(listing, now)) {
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

    private User lockBuyer(Integer buyerId) {
        return userRepository.findLockedById(buyerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    @Transactional
    public ResaleListingResponse reserveListing(Integer listingId, Integer buyerId) {
        User buyer = lockBuyer(buyerId);
        ResaleListing listing = resaleListingRepository.findByIdForUpdate(listingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));

        if (listing.getSeller().getId().equals(buyerId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot buy your own resale listing");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !expired(listing, now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Resale listing is not available");
        }

        var match = listing.getTicket().getSeat().getMatch();
        if (!transferable(listing, now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This ticket is no longer available for resale");
        }

        long activeTickets = ticketStore.countActiveTicketsByOwnerAndMatch(buyerId, match.getId());
        long activeLocks = seatRepository.countActiveLocksByUserAndMatch(buyerId, match.getId(), now);
        long reservations = resaleListingRepository.activeReservations(buyerId, match.getId(), now);
        if (activeTickets + activeLocks + reservations + 1 > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Exceeds maximum of " + match.getMaxTicketsPerUser() + " tickets per user for this match");
        }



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
        paymentMode.requireSandbox();
        lockBuyer(buyerId);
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

        var match = listing.getTicket().getSeat().getMatch();
        long allocated = ticketStore.countActiveTicketsByOwnerAndMatch(buyerId, match.getId())
                + seatRepository.countActiveLocksByUserAndMatch(buyerId, match.getId(), now)
                + resaleListingRepository.activeReservations(buyerId, match.getId(), now);
        if (!transferable(listing, now) || allocated > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This reservation is no longer eligible for payment");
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
