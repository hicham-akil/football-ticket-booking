package com.backend.resale.service;

import com.backend.common.ListSort;

import com.backend.common.exception.InvalidFieldException;
import com.backend.common.response.PagedResponse;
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
import org.springframework.transaction.annotation.Isolation;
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
    private final com.backend.match.repository.match.MatchRepository matches;
    private final TicketStore ticketStore;
    private final com.backend.order.service.TicketAllowance allowance;
    private final com.backend.order.service.PaymentAttempts attempts;
    private final UserRepository userRepository;
    private final ResaleMapper resaleMapper;
    private final Clock clock;
    private final org.springframework.context.ApplicationEventPublisher events;
    private final com.backend.order.service.PaymentMode paymentMode;

    public PagedResponse<PublicListing> getActiveListings(ResaleListingStatus status,
                                                                Integer matchId,
                                                                BigDecimal minPrice,
                                                                BigDecimal maxPrice,
                                                                Pageable pageable) {
        pageable = listingPage(pageable);
        Page<ResaleListing> page = resaleListingRepository
                .findActiveByFilters(LocalDateTime.now(clock),
                        status == null || status == ResaleListingStatus.ACTIVE, matchId, minPrice, maxPrice, pageable);
        return PagedResponse.from(page.map(resaleMapper::toPublic));
    }

    public PagedResponse<PersonalListing> getMyListings(AuthenticatedUser user,
                                                            ResaleListingStatus status,
                                                            Integer matchId,
                                                            BigDecimal minPrice,
                                                            BigDecimal maxPrice,
                                                            Pageable pageable) {
        pageable = listingPage(pageable);
        var page = resaleListingRepository.findBySellerAndFilters(LocalDateTime.now(clock),
                user.id(), status, matchId, minPrice, maxPrice, pageable);
        var limits = matchesAtLimit(page, user);
        return PagedResponse.from(page.map(listing ->
                new PersonalListing(resaleMapper.toResponse(listing), actions(listing, user, limits))));
    }

    public PagedResponse<ViewerListing> purchases(AuthenticatedUser user, Pageable pageable) {
        var page = resaleListingRepository.purchases(user.id(), LocalDateTime.now(clock), listingPage(pageable));
        return PagedResponse.from(page.map(row -> viewerListing(row, user, Set.of())));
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
        pageable = listingPage(pageable);
        var page = resaleListingRepository.findActiveByFilters(LocalDateTime.now(clock),
                        status == null || status == ResaleListingStatus.ACTIVE, matchId, minPrice, maxPrice, pageable);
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
        var payment = listing.getPaymentStatus();
        var ticket = listing.getTicket();
        if (listing.getStatus() == ResaleListingStatus.SOLD && ticket.getRefundedAt() != null
                && ticket.getQrToken().equals(listing.getNewQrToken())) {
            payment = PaymentStatus.REFUNDED;
        }
        return new ViewerListing(resaleMapper.toPublic(listing), actions,
                actions.isBuyer() ? listing.getReservedUntil() : null,
                actions.isBuyer() ? payment : null);
    }

    private ListingActions actions(ResaleListing listing, AuthenticatedUser user, Set<Integer> limits) {
        boolean seller = listing.getSeller().getId().equals(user.id());
        LocalDateTime now = LocalDateTime.now(clock);
        boolean buyer = !listing.expiredAt(now) && listing.getBuyer() != null && listing.getBuyer().getId().equals(user.id());
        boolean available = listing.getStatus() == ResaleListingStatus.ACTIVE || listing.expiredAt(now);
        // Inventory limits are rechecked under lock when reserving.
        var match = listing.getTicket().getSeat().getMatch();
        boolean reserve = !seller && available && !match.isSalesPaused() && transferable(listing, now) && !limits.contains(match.getId());
        boolean pay = buyer && transferable(listing, now) && listing.getStatus() == ResaleListingStatus.RESERVED
                && listing.getReservedUntil() != null && listing.getReservedUntil().isAfter(now);
        boolean supporter = user.role() == Role.SUPPORTER;
        return new ListingActions(seller, buyer, supporter && reserve, supporter && pay, available && (seller || user.role() == Role.ADMIN));
    }

    private static boolean transferable(ResaleListing listing, LocalDateTime now) {
        Ticket ticket = listing.getTicket();
        var match = ticket.getSeat().getMatch();
        return ticket.getStatus() == TicketStatus.FOR_SALE
                && ticket.getOwner().getId().equals(listing.getSeller().getId())
                && match.isPublished() && match.getKickoffAt().isAfter(now)
                && match.getStatus().allowsBooking();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResaleListingResponse createListing(Integer userId, CreateResaleListingRequest request) {
        matches.guardTicket(request.ticketId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
        userRepository.lockSupporter(userId);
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
        if (match.isSalesPaused() || !match.isPublished() || !match.getStatus().allowsBooking()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is not open for ticket resale");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot resell tickets after kickoff");
        }

        if (request.price().compareTo(ticket.getOriginalPrice().min(ticket.getPricePaid())) > 0) {
            throw new InvalidFieldException("price", ticket.getPricePaid().compareTo(ticket.getOriginalPrice()) < 0
                    ? "Price cannot exceed the price paid." : "Price cannot exceed the original ticket price.");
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

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResaleListingResponse withdrawListing(Integer listingId, AuthenticatedUser currentUser) {
        guardListing(listingId);
        ResaleListing listing = lockListing(listingId);

        if (currentUser.role() != Role.ADMIN && !listing.getSeller().getId().equals(currentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !listing.expiredAt(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only active resale listings can be withdrawn");
        }

        listing.setPaymentReference(null);
        listing.setPaymentStatus(PaymentStatus.NOT_ATTEMPTED);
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

    private void guardListing(Integer id) {
        matches.guardListing(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));
    }

    private ResaleListing lockListing(Integer id) {
        var listing = resaleListingRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resale listing not found"));
        ticketStore.findByIdForUpdate(listing.getTicket().getId()).orElseThrow();
        return listing;
    }

    private User lockBuyer(Integer buyerId) {
        return userRepository.lockSupporter(buyerId);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResaleListingResponse reserveListing(Integer listingId, Integer buyerId) {
        guardListing(listingId);
        User buyer = lockBuyer(buyerId);
        ResaleListing listing = lockListing(listingId);

        if (listing.getSeller().getId().equals(buyerId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot buy your own resale listing");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (listing.getStatus() != ResaleListingStatus.ACTIVE && !listing.expiredAt(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Resale listing is not available");
        }

        var match = listing.getTicket().getSeat().getMatch();
        if (match.isSalesPaused() || !transferable(listing, now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This ticket is no longer available for resale");
        }

        allowance.requireCapacity(buyerId, match, now, 1);

        listing.setPaymentReference(null);
        listing.setPaymentStatus(PaymentStatus.NOT_ATTEMPTED);
        listing.setStatus(ResaleListingStatus.RESERVED);
        listing.setBuyer(buyer);
        var deadline = now.plus(RESERVATION_TTL).withNano(0);
        listing.setReservedUntil(deadline.isBefore(match.getKickoffAt()) ? deadline : match.getKickoffAt());
        resaleListingRepository.saveAndFlush(listing);

        log.info("Resale listing reserved: id={}, buyerId={}", listingId, buyerId);
        return resaleMapper.toResponse(
                resaleListingRepository.findWithDetailsById(listingId).orElse(listing));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResaleListingResponse payListing(Integer listingId, Integer buyerId, PaymentRequest request) {
        paymentMode.requireSandbox();
        guardListing(listingId);
        lockBuyer(buyerId);
        ResaleListing listing = lockListing(listingId);

        String reference = request.paymentReference().trim();
        if (listing.getStatus() == ResaleListingStatus.SOLD) {
            if (request.accepted() && listing.getBuyer() != null && listing.getBuyer().getId().equals(buyerId)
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
        allowance.requireCapacity(buyerId, match, now, 0);
        if (!transferable(listing, now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This reservation is no longer eligible for payment");
        }

        resaleListingRepository.findByPaymentReference(reference)
                .filter(existing -> !existing.getId().equals(listingId))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment reference already used");
                });

        if (!request.accepted() && reference.equals(listing.getPaymentReference())
                && listing.getPaymentStatus() == PaymentStatus.DECLINED) {
            return resaleMapper.toResponse(listing);
        }
        attempts.record("RESALE", reference, listingId, buyerId, listing.getPrice(), request.accepted());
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
        ticket.setPricePaid(listing.getPrice());
        ticket.setQrToken(newQrToken);
        ticket.setStatus(TicketStatus.VALID);
        ticketStore.save(ticket);

        events.publishEvent(com.backend.order.service.BookingConfirmed.paid(
                listing.getBuyer().getEmail(), "Resale #" + listingId, match, 1, listing.getPrice()));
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
    private Pageable listingPage(Pageable page) {
        ListSort.validate(page, "id", "createdAt", "updatedAt", "status", "price", "reservedUntil", "paymentStatus", "paidAt", "transferredAt");
        return ListSort.stable(page, org.springframework.data.domain.Sort.by("createdAt", "id").descending());
    }
}
