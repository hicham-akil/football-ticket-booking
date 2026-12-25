package com.backend.ticketing;

import com.backend.TestcontainersConfiguration;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.dto.match.MatchResponse;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.team.UpdateTeamStadiumRequest;
import com.backend.match.dto.match.UpdateMatchStatusRequest;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.service.match.MatchAdminService;
import com.backend.match.service.team.TeamService;
import com.backend.order.dto.order.CreateOrderRequest;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;
import com.backend.order.service.OrderService;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.resale.service.ResaleService;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.dto.seat.SeatLockResponse;
import com.backend.seat.dto.seat.SeatResponse;
import com.backend.seat.dto.zone.ZoneAvailabilityResponse;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.service.SeatService;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.stadium.dto.StadiumRequest;
import com.backend.stadium.dto.StadiumResponse;
import com.backend.stadium.service.StadiumService;
import com.backend.ticket.dto.QrValidationRequest;
import com.backend.ticket.dto.QrValidationResponse;
import com.backend.ticket.dto.TicketResponse;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.service.TicketService;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.service.ZoneService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@org.springframework.test.context.ActiveProfiles("sandbox")
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="
})
class TicketingEndToEndIntegrationTest {

    @Autowired private StadiumService stadiumService;
    @Autowired private ZoneService zoneService;
    @Autowired private TeamService teamService;
    @Autowired private CompetitionRepository competitionRepository;
    @Autowired private TeamRepository teamRepository;
    @Autowired private MatchRepository matchRepository;
    @Autowired private MatchAdminService matchAdminService;
    @Autowired private SeatService seatService;
    @Autowired private OrderService orderService;
    @Autowired private TicketService ticketService;
    @Autowired private ResaleService resaleService;
    @Autowired private UserRepository userRepository;

    @Test
    void fullTicketingAndResaleLifecycleWorksEndToEnd() {
        User sellerUser = userRepository.save(User.create(
                "Seller", "One", "seller.e2e@example.com", null, "hash", Role.SUPPORTER));
        User buyerUser = userRepository.save(User.create(
                "Buyer", "Two", "buyer.e2e@example.com", null, "hash", Role.SUPPORTER));
        AuthenticatedUser sellerAuth = new AuthenticatedUser(
                sellerUser.getId(), sellerUser.getEmail(), "hash", Role.SUPPORTER);
        AuthenticatedUser buyerAuth = new AuthenticatedUser(
                buyerUser.getId(), buyerUser.getEmail(), "hash", Role.SUPPORTER);

        // 1. Stadium, Zone, Team mapping
        StadiumResponse stadium = stadiumService.create(
                new StadiumRequest("E2E Arena", "Rabat", "Morocco"));
        ZoneResponse zone = zoneService.createZone(
                stadium.id(), new ZoneRequest("VIP", 2, 2));

        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(77001, "Rabat FC", "Rabat", "RBT", null, "E2E Arena", null));
        Team away = teamRepository.save(Team.create(77002, "Casa FC", "Casa", "CAS", null, "Casa Arena", null));
        teamService.assignStadium(home.getId(), new UpdateTeamStadiumRequest(stadium.id()));

        Match match = matchRepository.save(Match.create(
                88001, pl, 2026, 5, home, away,
                teamRepository.findById(home.getId()).orElseThrow().getStadium(),
                LocalDateTime.now().plusDays(14), MatchStatus.SCHEDULED, null
        ));

        // 2. Publish -> Unpublish -> Re-publish
        matchAdminService.publish(match.getId(), new PublishMatchRequest(
                List.of(new PublishMatchRequest.ZonePrice(zone.id(), new BigDecimal("120.00"))), 2));
        matchAdminService.unpublish(match.getId());
        matchAdminService.publish(match.getId(), new PublishMatchRequest(
                List.of(new PublishMatchRequest.ZonePrice(zone.id(), new BigDecimal("120.00"))), 2));

        List<ZoneAvailabilityResponse> availability = seatService
                .getZoneAvailability(match.getId(), PageRequest.of(0, 5))
                .content();
        assertThat(availability).hasSize(1);
        assertThat(availability.getFirst().availableSeats()).isEqualTo(4);

        List<SeatResponse> seats = seatService.getMatchSeats(
                match.getId(), zone.id(), SeatStatus.AVAILABLE, PageRequest.of(0, 10)).content();
        assertThat(seats).hasSize(4);

        // 3. Seat locking & maxTicketsPerUser enforcement
        Integer seat1 = seats.get(0).id();
        Integer seat2 = seats.get(1).id();
        Integer seat3 = seats.get(2).id();

        SeatLockResponse lockResp = seatService.lockSeats(
                match.getId(), sellerUser.getId(), new SeatLockRequest(List.of(seat1, seat2)));
        assertThat(lockResp.seats()).hasSize(2);

        // Another user cannot lock already-locked seat
        assertThatThrownBy(() -> seatService.lockSeats(
                match.getId(), buyerUser.getId(), new SeatLockRequest(List.of(seat1))))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        // Seller cannot exceed maxTicketsPerUser (2)
        assertThatThrownBy(() -> seatService.lockSeats(
                match.getId(), sellerUser.getId(), new SeatLockRequest(List.of(seat3))))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        // 4. Create Order -> Declined Payment -> Accepted Payment (Idempotent)
        OrderResponse pending = orderService.createOrder(
                sellerUser.getId(), new CreateOrderRequest(match.getId(), List.of(seat1, seat2)));
        assertThat(pending.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(pending.totalAmount()).isEqualByComparingTo("240.00");

        OrderResponse declined = orderService.pay(
                pending.id(), sellerAuth, new PaymentRequest("pay-declined-1", false));
        assertThat(declined.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(declined.paymentStatus()).isEqualTo(PaymentStatus.DECLINED);

        OrderResponse paid = orderService.pay(
                pending.id(), sellerAuth, new PaymentRequest("pay-accepted-1", true));
        assertThat(paid.status()).isEqualTo(OrderStatus.PAID);
        assertThat(paid.paymentStatus()).isEqualTo(PaymentStatus.ACCEPTED);

        // Idempotent retry with same reference returns PAID
        OrderResponse idempotentPaid = orderService.pay(
                pending.id(), sellerAuth, new PaymentRequest("pay-accepted-1", true));
        assertThat(idempotentPaid.status()).isEqualTo(OrderStatus.PAID);

        // 5. Tickets issued
        List<TicketResponse> sellerTickets = ticketService.getMyTickets(
                sellerUser.getId(), null, null, PageRequest.of(0, 10)).content();
        assertThat(sellerTickets).hasSize(2);
        TicketResponse ticketToResell = sellerTickets.get(0);
        TicketResponse ticketToScan = sellerTickets.get(1);
        String originalQr = ticketToResell.qrToken();

        // 6. Resale: List -> Reserve -> Pay -> QR rotation
        ResaleListingResponse listing = resaleService.createListing(
                sellerUser.getId(), new CreateResaleListingRequest(ticketToResell.id(), new BigDecimal("120.00")));
        assertThat(listing.status()).isEqualTo(ResaleListingStatus.ACTIVE);

        ResaleListingResponse reserved = resaleService.reserveListing(listing.id(), buyerUser.getId());
        assertThat(reserved.status()).isEqualTo(ResaleListingStatus.RESERVED);

        ResaleListingResponse sold = resaleService.payListing(
                listing.id(), buyerUser.getId(), new PaymentRequest("resale-pay-1", true));
        assertThat(sold.status()).isEqualTo(ResaleListingStatus.SOLD);

        // Old QR token is rejected with resale message
        QrValidationResponse oldQrCheck = ticketService.validateQr(new QrValidationRequest(originalQr));
        assertThat(oldQrCheck.valid()).isFalse();
        assertThat(oldQrCheck.message()).contains("resale");

        // Buyer owns the ticket with a new QR token, and QR check-in marks it USED
        List<TicketResponse> buyerTickets = ticketService.getMyTickets(
                buyerUser.getId(), null, null, PageRequest.of(0, 10)).content();
        assertThat(buyerTickets).hasSize(1);
        String newQr = buyerTickets.getFirst().qrToken();
        assertThat(newQr).isNotEqualTo(originalQr);

        QrValidationResponse validScan = ticketService.validateQr(new QrValidationRequest(newQr));
        assertThat(validScan.valid()).isTrue();
        assertThat(validScan.status()).isEqualTo(TicketStatus.USED);

        // Second scan of USED ticket fails
        QrValidationResponse secondScan = ticketService.validateQr(new QrValidationRequest(newQr));
        assertThat(secondScan.valid()).isFalse();

        // 7. Order cancellation & refund on a separate order
        SeatLockResponse lock3 = seatService.lockSeats(
                match.getId(), buyerUser.getId(), new SeatLockRequest(List.of(seat3)));
        assertThat(lock3.seats()).hasSize(1);
        OrderResponse order3 = orderService.createOrder(
                buyerUser.getId(), new CreateOrderRequest(match.getId(), List.of(seat3)));
        orderService.pay(order3.id(), buyerAuth, new PaymentRequest("pay-cancel-3", true));
        OrderResponse refunded = orderService.cancel(order3.id(), buyerAuth);
        assertThat(refunded.status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(refunded.paymentStatus()).isEqualTo(PaymentStatus.REFUNDED);

        // Seat 3 is back to AVAILABLE
        List<SeatResponse> seat3After = seatService.getMatchSeats(
                match.getId(), zone.id(), SeatStatus.AVAILABLE, PageRequest.of(0, 10)).content();
        assertThat(seat3After.stream().map(SeatResponse::id)).contains(seat3);

        // Clean up unused warning check on ticketToScan
        assertThat(ticketToScan.status()).isEqualTo(TicketStatus.VALID);
        MatchResponse statusUpdated = matchAdminService.updateStatus(
                match.getId(), new UpdateMatchStatusRequest(MatchStatus.TIMED));
        assertThat(statusUpdated.status()).isEqualTo(MatchStatus.TIMED);
    }
}
