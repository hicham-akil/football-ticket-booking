package com.backend.ticketing;

import com.backend.TestcontainersConfiguration;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.order.dto.order.CreateOrderRequest;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.entity.Order;
import com.backend.order.enums.OrderStatus;
import com.backend.order.repository.OrderRepository;
import com.backend.order.service.OrderService;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.entity.ResaleListing;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.resale.service.ResaleService;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.repository.SeatRepository;
import com.backend.seat.service.SeatService;
import com.backend.security.JwtService;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.ticket.entity.Ticket;
import com.backend.match.service.match.MatchAdminService;
import com.backend.match.dto.match.UpdateMatchStatusRequest;
import com.backend.order.enums.PaymentStatus;
import com.backend.ticket.dto.QrValidationRequest;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.repository.TicketStore;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@org.springframework.test.context.ActiveProfiles("sandbox")
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token=",
        "app.security.rate-limit.enabled=false",
        // Use Boot's real sender configuration. No external SMTP or delivery during these transaction tests.
        "spring.mail.host=127.0.0.1",
        "spring.mail.port=1",
        "footpass.recovery.from=sender@example.com",
        "app.email.interval=1d"
})
@AutoConfigureMockMvc
class TicketingHttpAndConcurrencyIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private com.backend.match.service.match.MatchPricing pricing;
    @Autowired private MatchAdminService matchAdmin;
    @Autowired private org.springframework.transaction.support.TransactionTemplate transactions;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private StadiumRepository stadiumRepository;
    @Autowired private ZoneRepository zoneRepository;
    @Autowired private CompetitionRepository competitionRepository;
    @Autowired private TeamRepository teamRepository;
    @Autowired private MatchRepository matchRepository;
    @Autowired private SeatRepository seatRepository;
    @Autowired private SeatService seatService;
    @Autowired private OrderRepository orderRepository;
    @Autowired private OrderService orderService;
    @Autowired private TicketStore ticketStore;
    @Autowired private ResaleListingRepository resaleListingRepository;
    @Autowired private ResaleService resaleService;

    private User admin;
    private User mgmt;
    private User user1;
    private User user2;
    private String adminToken;
    private String mgmtToken;
    private String user1Token;
    private String user2Token;

    @BeforeEach
    void setUpUsers() {
        admin = userRepository.findByEmail("admin.http@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Admin", "Http", "admin.http@example.com", null, "hash", Role.ADMIN)));
        mgmt = userRepository.findByEmail("mgmt.http@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Mgmt", "Http", "mgmt.http@example.com", null, "hash", Role.MANAGEMENT)));
        user1 = userRepository.findByEmail("user1.http@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "User", "One", "user1.http@example.com", null, "hash", Role.SUPPORTER)));
        user2 = userRepository.findByEmail("user2.http@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "User", "Two", "user2.http@example.com", null, "hash", Role.SUPPORTER)));

        adminToken = jwtService.generateToken(admin);
        mgmtToken = jwtService.generateToken(mgmt);
        user1Token = jwtService.generateToken(user1);
        user2Token = jwtService.generateToken(user2);
    }

    @Test
    void httpApisEnforceAuthorizationValidationCrossUserAccessAndResaleEdgeCases() throws Exception {
        Stadium stadium = stadiumRepository.save(Stadium.create("HTTP Arena", "Agadir", "Morocco"));
        Zone zone = zoneRepository.save(Zone.create(stadium, "Main Stand", 2, 2));
        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(55001, "Agadir FC", "Agadir", "AGD", null, "HTTP Arena", stadium));
        Team away = teamRepository.save(Team.create(55002, "Fes FC", "Fes", "FES", null, "Fes Arena", null));
        Match match = matchRepository.save(Match.create(
                55101, pl, 2026, 9, home, away, stadium,
                LocalDateTime.now().plusDays(12), MatchStatus.SCHEDULED, null));

        // Unpublished match: 404 for public, 200 for admin
        mockMvc.perform(get("/api/matches/" + match.getId()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message").value("Match not found"));
        mockMvc.perform(get("/api/matches/" + match.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Match retrieved successfully"))
                .andExpect(jsonPath("$.data.published").value(false));

        // Publish via HTTP
        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"zonePrices\":[{\"zoneId\":" + zone.getId() + ",\"price\":80.00}],\"maxTicketsPerUser\":2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Match published successfully"))
                .andExpect(jsonPath("$.data.seatsCreated").value(4));

        // Update match status via HTTP
        mockMvc.perform(patch("/api/admin/matches/" + match.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"TIMED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Match status updated successfully"))
                .andExpect(jsonPath("$.data.status").value("TIMED"));

        // Public seat & zone availability
        MvcResult seatsRes = mockMvc.perform(get("/api/matches/" + match.getId() + "/seats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Seats retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(4))
                .andReturn();
        JsonNode seatsContent = objectMapper.readTree(seatsRes.getResponse().getContentAsString()).get("data").get("content");
        int seat1 = seatsContent.get(0).get("id").asInt();
        int seat2 = seatsContent.get(1).get("id").asInt();

        mockMvc.perform(get("/api/matches/" + match.getId() + "/zones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Zone availability retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.content[0].availableSeats").value(4));

        // Lock & Unlock seat via HTTP
        mockMvc.perform(post("/api/matches/" + match.getId() + "/seats/lock")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seatIds\":[" + seat1 + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Seats locked successfully"))
                .andExpect(jsonPath("$.data.seats[0].status").value("LOCKED"));

        mockMvc.perform(post("/api/matches/" + match.getId() + "/seats/unlock")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seatIds\":[" + seat1 + "]}"))
                .andExpect(status().isNoContent());

        // Re-lock and create order via HTTP
        mockMvc.perform(post("/api/matches/" + match.getId() + "/seats/lock")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seatIds\":[" + seat1 + "," + seat2 + "]}"))
                .andExpect(status().isOk());

        MvcResult orderRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":" + match.getId() + ",\"seatIds\":[" + seat1 + "," + seat2 + "]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Order created successfully"))
                .andExpect(jsonPath("$.data.orderedAt").isNotEmpty())
                .andExpect(jsonPath("$.data.totalAmount").value(160.00))
                .andReturn();
        int orderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        // Cross-user access to order -> 403
        mockMvc.perform(get("/api/orders/" + orderId)
                        .header("Authorization", "Bearer " + user2Token))
                .andExpect(status().isForbidden());

        // Pay order via HTTP
        mockMvc.perform(post("/api/orders/" + orderId + "/pay")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentReference\":\"http-pay-1\",\"accepted\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Order payment processed"))
                .andExpect(jsonPath("$.data.status").value("PAID"));

        // Fetch my tickets via HTTP
        MvcResult ticketsRes = mockMvc.perform(get("/api/tickets/me")
                        .header("Authorization", "Bearer " + user1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Tickets retrieved successfully"))
                .andReturn();
        JsonNode ticketNode = objectMapper.readTree(ticketsRes.getResponse().getContentAsString())
                .get("data").get("content").get(0);
        int ticketId = ticketNode.get("id").asInt();
        String qrToken = ticketNode.get("qrToken").asString();

        // Cross-user access to ticket -> 403
        mockMvc.perform(get("/api/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + user2Token))
                .andExpect(status().isForbidden());

        // Supporter cannot validate QR -> 403
        mockMvc.perform(post("/api/tickets/validate-qr")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":" + match.getId() + ",\"qrToken\":\"" + qrToken + "\"}"))
                .andExpect(status().isForbidden());

        // A rejected price must not mark the ticket FOR_SALE or create a listing.
        long before = resaleListingRepository.count();
        mockMvc.perform(post("/api/resale")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ticketId\":" + ticketId + ",\"price\":80.01}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.price").value("Price cannot exceed the original ticket price."));
        assertThat(resaleListingRepository.count()).isEqualTo(before);
        mockMvc.perform(get("/api/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + user1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("VALID"));

        // Resale: create -> withdraw -> recreate -> self-reserve 409 -> user2 reserve -> declined pay
        MvcResult listingRes = mockMvc.perform(post("/api/resale")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ticketId\":" + ticketId + ",\"price\":80.00}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Resale listing created successfully"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andReturn();
        int listing1Id = objectMapper.readTree(listingRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        mockMvc.perform(post("/api/resale/" + listing1Id + "/withdraw")
                        .header("Authorization", "Bearer " + user1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale listing withdrawn successfully"))
                .andExpect(jsonPath("$.data.status").value("WITHDRAWN"));

        MvcResult listing2Res = mockMvc.perform(post("/api/resale")
                        .header("Authorization", "Bearer " + user1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ticketId\":" + ticketId + ",\"price\":79.99}"))
                .andExpect(status().isCreated())
                .andReturn();
        int listing2Id = objectMapper.readTree(listing2Res.getResponse().getContentAsString()).get("data").get("id").asInt();

        // Seller cannot reserve own listing -> 409
        mockMvc.perform(post("/api/resale/" + listing2Id + "/reserve")
                        .header("Authorization", "Bearer " + user1Token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OWN_LISTING"));

        // User2 reserves and sends declined payment
        mockMvc.perform(post("/api/resale/" + listing2Id + "/reserve")
                        .header("Authorization", "Bearer " + user2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale listing reserved successfully"))
                .andExpect(jsonPath("$.data.status").value("RESERVED"));

        mockMvc.perform(post("/api/resale/" + listing2Id + "/pay")
                        .header("Authorization", "Bearer " + user2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentReference\":\"resale-dec-1\",\"accepted\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale payment processed"))
                .andExpect(jsonPath("$.data.status").value("RESERVED"))
                .andExpect(jsonPath("$.data.paymentStatus").value("DECLINED"));

        jdbcTemplate.update("UPDATE matches SET kickoff_at = ? WHERE id = ?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(45), match.getId());
        // Management scans second ticket via HTTP
        int ticket2Id = objectMapper.readTree(ticketsRes.getResponse().getContentAsString())
                .get("data").get("content").get(1).get("id").asInt();
        String qr2 = objectMapper.readTree(ticketsRes.getResponse().getContentAsString())
                .get("data").get("content").get(1).get("qrToken").asString();

        mockMvc.perform(post("/api/tickets/validate-qr")
                        .header("Authorization", "Bearer " + mgmtToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":" + match.getId() + ",\"qrToken\":\"" + qr2 + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("QR validation processed"))
                .andExpect(jsonPath("$.data.valid").value(true))
                .andExpect(jsonPath("$.data.status").value("USED"))
                .andExpect(jsonPath("$.data.ticketId").value(ticket2Id));
    }

    @Autowired private com.backend.ticket.service.TicketService ticketService;

    private <T> List<T> race(java.util.concurrent.Callable<T> first, java.util.concurrent.Callable<T> second)
            throws Exception {
        var gate = new java.util.concurrent.CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var jobs = List.of(first, second).stream().map(task -> pool.submit(() -> {
                gate.await(10, java.util.concurrent.TimeUnit.SECONDS);
                return task.call();
            })).toList();
            List<T> results = new ArrayList<>();
            for (var job : jobs) results.add(job.get(30, java.util.concurrent.TimeUnit.SECONDS));
            return results;
        }
    }

    private boolean succeedsOrConflicts(Runnable action) {
        try {
            action.run();
            return true;
        } catch (org.springframework.web.server.ResponseStatusException conflict) {
            assertThat(conflict.getStatusCode().value()).isEqualTo(409);
            return false;
        }
    }

    private record Fixture(int id, List<Integer> seats, AuthenticatedUser owner) {}

    private Fixture publishFixture(int code) throws Exception {
        var venue = stadiumRepository.save(Stadium.create("Arena " + code, "Rabat", "Morocco"));
        var zone = zoneRepository.save(Zone.create(venue, "North", 1, 10));
        var home = teamRepository.save(Team.create(code * 2, "Red " + code, "Red", "RED", null, null, venue));
        var away = teamRepository.save(Team.create(code * 2 + 1, "Blue " + code, "Blue", "BLU", null, null, null));
        var match = matchRepository.save(Match.create(code, competitionRepository.findByCode("PL").orElseThrow(),
                2026, 1, home, away, venue, LocalDateTime.now(java.time.ZoneOffset.UTC).plusDays(3), MatchStatus.TIMED, null));
        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"maxTicketsPerUser\":10,\"zonePrices\":[{\"zoneId\":" + zone.getId() + ",\"price\":50}]}"))
                .andExpect(status().isOk());
        var ids = seatRepository.findByMatchId(match.getId(), PageRequest.of(0, 10)).stream().map(Seat::getId).toList();
        return new Fixture(match.getId(), ids, new AuthenticatedUser(user1.getId(), user1.getEmail(), "hash", Role.SUPPORTER));
    }

    private OrderResponse pending(Fixture f, int from, int to) {
        var ids = f.seats().subList(from, to);
        seatService.lockSeats(f.id(), f.owner().id(), new SeatLockRequest(ids));
        return orderService.createOrder(f.owner().id(), new CreateOrderRequest(f.id(), ids));
    }

    @Test
    void retriesDoNotExtendHoldsAndSalesPauseHonorsExistingBuyers() throws Exception {
        var f = publishFixture(69501);
        var first = f.seats().subList(0, 2);
        var held = seatService.lockSeats(f.id(), user1.getId(), new SeatLockRequest(first));
        int zone = held.seats().getFirst().zoneId();
        jdbcTemplate.update("UPDATE seats SET lock_expires_at=DATE_SUB(lock_expires_at, INTERVAL 2 MINUTE) WHERE match_id=? AND status='LOCKED'", f.id());
        var retry = seatService.lockSeats(f.id(), user1.getId(), new SeatLockRequest(first));
        assertThat(retry.lockExpiresAt()).isEqualTo(held.lockExpiresAt().minusMinutes(2));
        assertThat(succeedsOrConflicts(() -> seatService.lockSeats(f.id(), user1.getId(),
                new SeatLockRequest(f.seats().subList(1, 3))))).isFalse();
        assertThat(succeedsOrConflicts(() -> seatService.lockSeats(f.id(), user1.getId(),
                new SeatLockRequest(first.subList(0, 1))))).isFalse();
        mockMvc.perform(get("/api/matches/" + f.id() + "/seats/suggestions?zoneId=" + zone + "&count=2"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(f.seats().get(2)))
                .andExpect(jsonPath("$.data[1].page").value(0));
        mockMvc.perform(get("/api/matches/" + f.id() + "/seats/suggestions?zoneId=" + zone + "&count=11"))
                .andExpect(status().isBadRequest());
        var path = "/api/admin/matches/" + f.id() + "/sales";
        for (var token : List.of(user1Token, mgmtToken, adminToken)) {
            mockMvc.perform(patch(path).header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"paused\":true}"))
                    .andExpect(token.equals(adminToken) ? status().isNoContent() : status().isForbidden());
        }
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM staff_audit WHERE target=?", Integer.class, path))
                .isEqualTo(3);
        assertThat(succeedsOrConflicts(() -> seatService.lockSeats(f.id(), user2.getId(),
                new SeatLockRequest(f.seats().subList(3, 4))))).isFalse();
        assertThat(seatService.lockSeats(f.id(), user1.getId(), new SeatLockRequest(first)).lockExpiresAt())
                .isEqualTo(retry.lockExpiresAt());
        var order = orderService.createOrder(user1.getId(), new CreateOrderRequest(f.id(), first));
        orderService.pay(order.id(), f.owner(), new PaymentRequest("paused-payment", true));
        assertThat(succeedsOrConflicts(() -> matchAdmin.unpublish(f.id()))).isFalse();
        matchAdmin.pauseSales(f.id(), false);
        assertThat(pending(f, 3, 4).status()).isEqualTo(OrderStatus.PENDING);
        mockMvc.perform(post("/api/resale").header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    }

    @Test
    void historySurvivesUnpublicationAndKickoffCapsBothDeadlines() throws Exception {
        var f = publishFixture(69502);
        var history = pending(f, 0, 1);
        orderService.cancel(history.id(), f.owner());
        var zoneId = history.items().getFirst().zoneId();
        var request = new com.backend.match.dto.match.PublishMatchRequest(
                List.of(new com.backend.match.dto.match.PublishMatchRequest.ZonePrice(zoneId, BigDecimal.valueOf(70))), 4);
        matchAdmin.unpublish(f.id());
        assertThat(succeedsOrConflicts(() -> matchAdmin.publish(f.id(), request))).isFalse();
        matchAdmin.publish(f.id(), new com.backend.match.dto.match.PublishMatchRequest(
                request.zonePrices(), 4, pricing.preview(f.id()).revision(), List.of()));
        assertThat(orderService.getById(history.id(), f.owner()).items()).isEqualTo(history.items());
        assertThat(seatRepository.countByMatchId(f.id())).isEqualTo(10);
        var kickoff = LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(5).withNano(0);
        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?", kickoff, f.id());
        var ids = f.seats().subList(0, 1);
        var lock = seatService.lockSeats(f.id(), user1.getId(), new SeatLockRequest(ids));
        assertThat(lock.seats().getFirst().price()).isEqualByComparingTo("70");
        assertThat(lock.lockExpiresAt()).isEqualTo(kickoff);
        var order = orderService.createOrder(user1.getId(), new CreateOrderRequest(f.id(), ids));
        assertThat(order.expiresAt()).isEqualTo(kickoff);
        assertThat(orderService.createOrder(user1.getId(), new CreateOrderRequest(f.id(), ids)).expiresAt()).isEqualTo(kickoff);
    }

    @Test
    void suggestionsStayInOneRowAndCrossInventoryPagesWithoutHoldingSeats() throws Exception {
        var f = publishFixture(69503);
        var zone = jdbcTemplate.queryForObject("SELECT zone_id FROM seats WHERE id=?", Integer.class, f.seats().getFirst());
        matchAdmin.unpublish(f.id());
        jdbcTemplate.update("UPDATE zones SET seats_per_row=51,row_count=2 WHERE id=?", zone);
        matchAdmin.publish(f.id(), new com.backend.match.dto.match.PublishMatchRequest(
                List.of(new com.backend.match.dto.match.PublishMatchRequest.ZonePrice(zone, BigDecimal.valueOf(50))), 4));
        jdbcTemplate.update("""
                UPDATE seats SET status='LOCKED', locked_by=?, lock_expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 2 MINUTE)
                WHERE match_id=? AND NOT (seat_row=1 AND seat_number=51 OR seat_row=2 AND seat_number IN (1,49,50))
                """, user2.getId(), f.id());
        var suggestion = seatService.suggest(f.id(), zone, 2);
        assertThat(suggestion).extracting(SeatService.SuggestedSeat::page).containsExactly(0, 1);
        assertThat(seatService.suggest(f.id(), zone, 3)).isEmpty();
        assertThat(seatRepository.findAllById(suggestion.stream().map(SeatService.SuggestedSeat::id).toList()))
                .allMatch(seat -> seat.getStatus() == SeatStatus.AVAILABLE && seat.getSeatRow() == 2);
    }

    @Test
    void onlyCommittedPaymentsQueueMailAndExistingResaleHoldsSurvivePause() throws Exception {
        var f = publishFixture(69504);
        var order = pending(f, 0, 2);
        String reference = "Order #" + order.id();
        String queued = "SELECT COUNT(*) FROM booking_email WHERE reference=?";
        var payment = new PaymentRequest("queued-payment", true);
        var checkout = new org.springframework.transaction.support.TransactionTemplate(
                transactions.getTransactionManager());
        checkout.setIsolationLevel(org.springframework.transaction.TransactionDefinition.ISOLATION_READ_COMMITTED);
        checkout.executeWithoutResult(tx -> {
            orderService.pay(order.id(), f.owner(), payment);
            tx.setRollbackOnly();
        });
        assertThat(jdbcTemplate.queryForObject(queued, Integer.class, reference)).isZero();
        assertThat(orderService.getById(order.id(), f.owner()).status()).isEqualTo(OrderStatus.PENDING);
        orderService.pay(order.id(), f.owner(), payment);
        orderService.pay(order.id(), f.owner(), payment);
        assertThat(jdbcTemplate.queryForObject(queued, Integer.class, reference)).isOne();
        var issued = ticketStore.findByOrderId(order.id());
        var reserved = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(issued.getFirst().getId(), BigDecimal.TEN));
        var other = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(issued.getLast().getId(), BigDecimal.TEN));
        resaleService.reserveListing(reserved.id(), user2.getId());
        matchAdmin.pauseSales(f.id(), true);
        assertThat(succeedsOrConflicts(() -> resaleService.reserveListing(other.id(), user2.getId()))).isFalse();
        var accepted = new PaymentRequest("queued-resale", true);
        resaleService.payListing(reserved.id(), user2.getId(), accepted);
        resaleService.payListing(reserved.id(), user2.getId(), accepted);
        assertThat(jdbcTemplate.queryForObject(queued, Integer.class, "Resale #" + reserved.id())).isOne();
        var ticket = ticketStore.findWithDetailsById(issued.getFirst().getId()).orElseThrow();
        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(10), f.id());
        assertThat(ticketService.validateQr(new QrValidationRequest(ticket.getQrToken(), f.id())).valid()).isTrue();
    }

    private void cancelMatch(Fixture f) {
        matchAdmin.updateStatus(f.id(), new UpdateMatchStatusRequest(MatchStatus.CANCELLED));
    }

    @Test
    void admissionRequiresMatchAndRefusedScansNeverConsumeTheTicket() throws Exception {
        var f = publishFixture(69301);
        var other = publishFixture(69302);
        var order = pending(f, 0, 1);
        orderService.pay(order.id(), f.owner(), new PaymentRequest("gate-1", true));
        var ticket = ticketStore.findByOrderId(order.id()).getFirst();
        String token = ticket.getQrToken();
        mockMvc.perform(post("/api/tickets/validate-qr")
                        .header("Authorization", "Bearer " + mgmtToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"qrToken\":\"" + token + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.matchId").exists());
        var scan = new QrValidationRequest(token, f.id());
        assertThat(ticketService.validateQr(scan).message()).contains("not opened");
        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).minusMinutes(31), f.id());
        assertThat(ticketService.validateQr(scan).message()).contains("closed");
        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(15), f.id());
        var wrong = ticketService.validateQr(new QrValidationRequest(token, other.id()));
        assertThat(wrong.valid()).isFalse();
        assertThat(wrong.message()).contains("different match");
        assertThat(wrong.code().name()).isEqualTo("WRONG_MATCH");
        assertThat(wrong.ticketId()).isNull();
        for (var paused : List.of(MatchStatus.SUSPENDED, MatchStatus.POSTPONED)) {
            matchAdmin.updateStatus(f.id(), new UpdateMatchStatusRequest(paused));
            assertThat(ticketService.validateQr(scan).valid()).isFalse();
            assertThat(succeedsOrConflicts(() -> pending(f, 1, 2))).isFalse();
            assertThat(succeedsOrConflicts(() -> resaleService.createListing(user1.getId(),
                    new CreateResaleListingRequest(ticket.getId(), BigDecimal.TEN)))).isFalse();
        }
        assertThat(ticketStore.findWithDetailsById(ticket.getId()).orElseThrow().getStatus()).isEqualTo(TicketStatus.VALID);
        matchAdmin.updateStatus(f.id(), new UpdateMatchStatusRequest(MatchStatus.IN_PLAY));
        assertThat(ticketService.validateQr(scan).valid()).isTrue();
        assertThat(ticketService.validateQr(scan).valid()).isFalse();
    }

    @Test
    void matchCancellationIsAtomicAndRefundsOnlyTheCurrentUnusedPurchase() throws Exception {
        var f = publishFixture(69101);
        var order = pending(f, 0, 4);
        orderService.pay(order.id(), f.owner(), new PaymentRequest("mixed", true));
        var issued = ticketStore.findByOrderId(order.id());
        var sold = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(issued.get(0).getId(), BigDecimal.TEN));
        resaleService.reserveListing(sold.id(), user2.getId());
        resaleService.payListing(sold.id(), user2.getId(), new PaymentRequest("mixed-sale", true));
        var reserved = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(issued.get(1).getId(), BigDecimal.TEN));
        resaleService.reserveListing(reserved.id(), user2.getId());
        var active = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(issued.get(2).getId(), BigDecimal.TEN));
        var unpaid = pending(f, 4, 5);
        var direct = pending(f, 5, 6);
        orderService.pay(direct.id(), f.owner(), new PaymentRequest("direct", true));
        seatService.lockSeats(f.id(), user1.getId(), new SeatLockRequest(List.of(f.seats().get(6))));
        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(30), f.id());
        var scan = new QrValidationRequest(issued.get(3).getQrToken(), f.id());
        assertThat(ticketService.validateQr(scan).valid()).isTrue();

        transactions.executeWithoutResult(tx -> {
            cancelMatch(f);
            assertThat(orderRepository.findById(direct.id()).orElseThrow().getPaymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
            tx.setRollbackOnly();
        });
        assertThat(orderRepository.findById(direct.id()).orElseThrow().getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(resaleListingRepository.findById(reserved.id()).orElseThrow().getStatus()).isEqualTo(ResaleListingStatus.RESERVED);
        assertThat(ticketStore.findByOrderId(order.id())).allMatch(t -> t.getRefundAmount() == null);

        cancelMatch(f);
        var first = ticketStore.findWithDetailsById(issued.getFirst().getId()).orElseThrow();
        cancelMatch(f);
        var buyer = new AuthenticatedUser(user2.getId(), user2.getEmail(), "hash", Role.SUPPORTER);
        var refunded = ticketService.getById(first.getId(), buyer);
        assertThat(first.getOwner().getId()).isEqualTo(user2.getId());
        assertThat(refunded.refundAmount()).isEqualByComparingTo("10");
        assertThat(refunded.refundedAt()).isEqualTo(first.getRefundedAt()).isNotNull();
        assertThat(refunded.qrToken()).isNull();
        assertThat(refunded.status()).isEqualTo(TicketStatus.CANCELLED);
        assertThat(resaleService.getViewerListing(sold.id(), buyer).paymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
        assertThat(resaleListingRepository.findById(sold.id()).orElseThrow().getStatus()).isEqualTo(ResaleListingStatus.SOLD);
        assertThat(orderService.getById(order.id(), f.owner()).refundAmount()).isEqualByComparingTo("100");
        assertThat(orderService.getById(direct.id(), f.owner()).paymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
        assertThat(orderService.getById(unpaid.id(), f.owner()).status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(ticketService.validateQr(scan).valid()).isFalse();
        assertThat(ticketStore.findWithDetailsById(issued.get(3).getId()).orElseThrow().getRefundAmount()).isNull();
        for (var listing : List.of(reserved, active)) {
            var closed = resaleListingRepository.findById(listing.id()).orElseThrow();
            assertThat(closed.getStatus()).isEqualTo(ResaleListingStatus.WITHDRAWN);
            assertThat(closed.getBuyer()).isNull();
            assertThat(closed.getReservedUntil()).isNull();
        }
        var inventory = seatRepository.findAllById(f.seats());
        assertThat(inventory).filteredOn(s -> s.getStatus() == SeatStatus.SOLD).singleElement()
                .satisfies(s -> assertThat(s.getId()).isEqualTo(issued.get(3).getSeat().getId()));
        assertThat(inventory).allMatch(s -> s.getPendingOrderId() == null && s.getLockExpiresAt() == null);
        assertThat(succeedsOrConflicts(() -> matchAdmin.updateStatus(f.id(),
                new UpdateMatchStatusRequest(MatchStatus.TIMED)))).isFalse();
        assertThat(succeedsOrConflicts(() -> resaleService.payListing(reserved.id(), user2.getId(),
                new PaymentRequest("after-cancellation", true)))).isFalse();
    }

    @Test
    void legacyCancellationAndRepeatTransfersRefundOnlyTheFinalOwner() throws Exception {
        var f = publishFixture(69401);
        var order = pending(f, 0, 1);
        orderService.pay(order.id(), f.owner(), new PaymentRequest("legacy-paid", true));
        assertThat(succeedsOrConflicts(() -> orderService.pay(order.id(), f.owner(),
                new PaymentRequest("legacy-paid", false)))).isFalse();
        var ticket = ticketStore.findByOrderId(order.id()).getFirst();
        var first = resaleService.createListing(user1.getId(),
                new CreateResaleListingRequest(ticket.getId(), new BigDecimal("40")));
        resaleService.reserveListing(first.id(), user2.getId());
        resaleService.payListing(first.id(), user2.getId(), new PaymentRequest("first-transfer", true));
        assertThat(succeedsOrConflicts(() -> resaleService.payListing(first.id(), user2.getId(),
                new PaymentRequest("first-transfer", false)))).isFalse();
        var second = resaleService.createListing(user2.getId(),
                new CreateResaleListingRequest(ticket.getId(), new BigDecimal("25")));
        resaleService.reserveListing(second.id(), user1.getId());
        resaleService.payListing(second.id(), user1.getId(), new PaymentRequest("second-transfer", true));

        jdbcTemplate.update("UPDATE matches SET status='CANCELLED' WHERE id=?", f.id());
        matchAdmin.reconcileCancelledMatches();
        matchAdmin.reconcileCancelledMatches();
        var previous = new AuthenticatedUser(user2.getId(), user2.getEmail(), "hash", Role.SUPPORTER);
        assertThat(resaleService.getViewerListing(first.id(), previous).paymentStatus()).isEqualTo(PaymentStatus.ACCEPTED);
        assertThat(resaleService.getViewerListing(second.id(), f.owner()).paymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
        assertThat(orderService.getById(order.id(), f.owner()).refundAmount()).isNull();
        assertThat(ticketService.getById(ticket.getId(), f.owner()).refundAmount()).isEqualByComparingTo("25");
        assertThat(succeedsOrConflicts(() -> matchAdmin.unpublish(f.id()))).isFalse();
    }

    @Test
    void cancellationSerializesWithHoldsCheckoutPaymentTransferAndAdmission() throws Exception {
        for (int step = 0; step < 5; step++) {
            var f = publishFixture(69200 + step);
            var ids = List.of(f.seats().getFirst());
            int uid = user1.getId();
            Runnable competing;
            if (step == 0) {
                competing = () -> seatService.lockSeats(f.id(), uid, new SeatLockRequest(ids));
            } else if (step == 1) {
                seatService.lockSeats(f.id(), uid, new SeatLockRequest(ids));
                competing = () -> orderService.createOrder(uid, new CreateOrderRequest(f.id(), ids));
            } else {
                int order = pending(f, 0, 1).id();
                var payment = new PaymentRequest("race-" + step, true);
                if (step == 2) {
                    competing = () -> orderService.pay(order, f.owner(), payment);
                } else {
                    orderService.pay(order, f.owner(), payment);
                    var ticket = ticketStore.findByOrderId(order).getFirst();
                    if (step == 3) {
                        int listing = resaleService.createListing(uid,
                                new CreateResaleListingRequest(ticket.getId(), BigDecimal.TEN)).id();
                        resaleService.reserveListing(listing, user2.getId());
                        competing = () -> resaleService.payListing(listing, user2.getId(), new PaymentRequest("race-transfer", true));
                    } else {
                        jdbcTemplate.update("UPDATE matches SET kickoff_at=? WHERE id=?",
                                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(15), f.id());
                        competing = () -> ticketService.validateQr(new QrValidationRequest(ticket.getQrToken(), f.id()));
                    }
                }
            }
            race(() -> { cancelMatch(f); return true; }, () -> succeedsOrConflicts(competing));
            assertThat(matchRepository.findById(f.id()).orElseThrow().getStatus()).isEqualTo(MatchStatus.CANCELLED);
            assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM orders WHERE match_id=? AND status IN ('PAID','PENDING')",
                    Integer.class, f.id())).isZero();
            assertThat(jdbcTemplate.queryForObject("""
                    SELECT COUNT(*) FROM seats s LEFT JOIN tickets t ON t.seat_id=s.id
                    WHERE s.match_id=? AND (s.status='LOCKED' OR (s.status='SOLD' AND t.status <> 'USED')
                    OR t.status IN ('VALID','FOR_SALE') OR (t.status='CANCELLED' AND t.refund_amount IS NULL))
                    """, Integer.class, f.id())).isZero();
        }
    }

    @Test
    void concurrentCheckoutTransferAndScanAreSingleUse() throws Exception {
        User user1 = userRepository.save(User.create("Race", "Seller", "race.seller@example.com", null, "hash", Role.SUPPORTER));
        User user2 = userRepository.save(User.create("Race", "Buyer", "race.buyer@example.com", null, "hash", Role.SUPPORTER));
        var venue = stadiumRepository.save(Stadium.create("Checkout Arena", "Rabat", "Morocco"));
        var zone = zoneRepository.save(Zone.create(venue, "North", 1, 3));
        var home = teamRepository.save(Team.create(55881, "Red", "Red", "RED", null, null, venue));
        var away = teamRepository.save(Team.create(55882, "Blue", "Blue", "BLU", null, null, null));
        var match = matchRepository.save(Match.create(55883, competitionRepository.findByCode("PL").orElseThrow(),
                2026, 1, home, away, venue, LocalDateTime.now().plusDays(3), MatchStatus.TIMED, null));
        int mid = match.getId();
        mockMvc.perform(post("/api/admin/matches/" + mid + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"zonePrices\":[{\"zoneId\":" + zone.getId() + ",\"price\":50}]}"))
                .andExpect(status().isOk());
        var ids = seatRepository.findByMatchId(mid, PageRequest.of(0, 10)).stream().map(Seat::getId).toList();
        var seat = List.of(ids.getFirst());
        var owner = new AuthenticatedUser(user1.getId(), user1.getEmail(), "hash", Role.SUPPORTER);
        seatService.lockSeats(mid, owner.id(), new SeatLockRequest(seat));
        var request = new CreateOrderRequest(mid, seat);
        var created = race(() -> orderService.createOrder(owner.id(), request, "checkout").id(),
                () -> orderService.createOrder(owner.id(), request, "checkout").id());
        int id = created.getFirst();
        assertThat(created).containsExactly(id, id);
        assertThat(orderService.createOrder(owner.id(), request).id()).isEqualTo(id);
        assertThat(succeedsOrConflicts(() -> orderService.createOrder(owner.id(),
                new CreateOrderRequest(mid, List.of(ids.get(1))), "checkout"))).isFalse();
        assertThat(succeedsOrConflicts(() -> seatService.unlockSeats(mid, owner.id(), new SeatLockRequest(seat)))).isFalse();
        var payment = new PaymentRequest("race-checkout", true);
        assertThat(race(() -> orderService.pay(id, owner, payment).status(),
                () -> orderService.pay(id, owner, payment).status())).containsOnly(OrderStatus.PAID);
        var issued = ticketStore.findByOrderId(id);
        assertThat(issued).hasSize(1);
        var ticket = issued.getFirst();
        mockMvc.perform(get("/api/tickets/" + ticket.getId()).header("Authorization", "Bearer " + mgmtToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.qrToken").doesNotExist());
        var listing = resaleService.createListing(owner.id(),
                new CreateResaleListingRequest(ticket.getId(), new BigDecimal("45.00")));
        assertThat(ticketService.getById(ticket.getId(), owner).qrToken()).isNull();
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> resaleService.reserveListing(listing.id(), mgmt.getId()))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class).hasMessageContaining("403");
        var competitor = userRepository.save(User.create("Second", "Buyer", "other.buyer@example.com", null, "hash", Role.SUPPORTER));
        var winners = race(() -> succeedsOrConflicts(() -> resaleService.reserveListing(listing.id(), user2.getId())),
                () -> succeedsOrConflicts(() -> resaleService.reserveListing(listing.id(), competitor.getId())));
        assertThat(winners).containsExactlyInAnyOrder(true, false);
        int buyer = winners.getFirst() ? user2.getId() : competitor.getId();
        var resalePayment = new PaymentRequest("race-transfer", true);
        assertThat(race(() -> resaleService.payListing(listing.id(), buyer, resalePayment).status(),
                () -> resaleService.payListing(listing.id(), buyer, resalePayment).status()))
                .containsOnly(ResaleListingStatus.SOLD);
        assertThat(succeedsOrConflicts(() -> orderService.cancel(id, owner))).isFalse();
        var transferred = ticketStore.findWithDetailsById(ticket.getId()).orElseThrow();
        assertThat(transferred.getOwner().getId()).isEqualTo(buyer);
        jdbcTemplate.update("UPDATE matches SET kickoff_at = ? WHERE id = ?",
                LocalDateTime.now(java.time.ZoneOffset.UTC).plusMinutes(45), mid);
        var scan = new com.backend.ticket.dto.QrValidationRequest(transferred.getQrToken(), mid);
        assertThat(race(() -> ticketService.validateQr(scan).valid(), () -> ticketService.validateQr(scan).valid()))
                .containsExactlyInAnyOrder(true, false);

        var next = List.of(ids.get(1));
        seatService.lockSeats(mid, owner.id(), new SeatLockRequest(next));
        var old = orderService.createOrder(owner.id(), new CreateOrderRequest(mid, next));
        jdbcTemplate.update("UPDATE seats SET lock_expires_at = ? WHERE id = ?", LocalDateTime.now().minusMinutes(1), ids.get(1));
        seatService.lockSeats(mid, user2.getId(), new SeatLockRequest(next));
        orderService.cancel(old.id(), owner);
        assertThat(seatRepository.findById(ids.get(1)).orElseThrow().isLockedBy(user2.getId(), LocalDateTime.now())).isTrue();

        var last = List.of(ids.get(2));
        seatService.lockSeats(mid, owner.id(), new SeatLockRequest(last));
        var expired = orderService.createOrder(owner.id(), new CreateOrderRequest(mid, last));
        jdbcTemplate.update("UPDATE orders SET ordered_at = ? WHERE id = ?", LocalDateTime.now().minusHours(1), expired.id());
        assertThat(orderService.getById(expired.id(), owner).status()).isEqualTo(OrderStatus.EXPIRED);
        var outcomes = race(() -> succeedsOrConflicts(() -> orderService.pay(expired.id(), owner,
                new PaymentRequest("late-pay", true))), () -> succeedsOrConflicts(orderService::cancelExpiredPendingOrders));
        assertThat(outcomes).containsExactly(false, true);
        assertThat(orderRepository.findById(expired.id()).orElseThrow().getStatus()).isEqualTo(OrderStatus.EXPIRED);
        assertThat(ticketStore.findByOrderId(expired.id())).isEmpty();
    }

    @Test
    void concurrentSeatLockAllowsOnlyOneWinner() throws Exception {
        Stadium stadium = stadiumRepository.save(Stadium.create("Race Arena", "Oujda", "Morocco"));
        Zone zone = zoneRepository.save(Zone.create(stadium, "Race Zone", 1, 1));
        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(55011, "Oujda FC", "Oujda", "OJD", null, "Race Arena", stadium));
        Team away = teamRepository.save(Team.create(55012, "Meknes FC", "Meknes", "MKN", null, "Meknes Arena", null));
        Match match = matchRepository.save(Match.create(
                55102, pl, 2026, 10, home, away, stadium,
                LocalDateTime.now().plusDays(15), MatchStatus.SCHEDULED, null));

        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"zonePrices\":[{\"zoneId\":" + zone.getId() + ",\"price\":50.00}]}"))
                .andExpect(status().isOk());

        Integer seatId = seatRepository.findByMatchId(match.getId(), PageRequest.of(0, 5))
                .getContent().getFirst().getId();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        List<Future<Boolean>> futures = new ArrayList<>();
        for (Integer uid : List.of(user1.getId(), user2.getId())) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await();
                try {
                    seatService.lockSeats(match.getId(), uid, new SeatLockRequest(List.of(seatId)));
                    return true;
                } catch (Exception ex) {
                    return false;
                }
            }));
        }

        ready.await();
        start.countDown();

        int successes = 0;
        for (Future<Boolean> f : futures) {
            if (f.get()) {
                successes++;
            }
        }
        pool.shutdown();

        assertThat(successes).isEqualTo(1);
    }

    @Test
    void scheduledCleanupJobsReleaseExpiredSeatLocksPendingOrdersAndResaleReservations() {
        Stadium stadium = stadiumRepository.save(Stadium.create("Cleanup Arena", "Marrakech", "Morocco"));
        Zone zone = zoneRepository.save(Zone.create(stadium, "Cleanup Zone", 1, 3));
        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(55021, "Kech FC", "Kech", "KCH", null, "Cleanup Arena", stadium));
        Team away = teamRepository.save(Team.create(55022, "Safi FC", "Safi", "SAF", null, "Safi Arena", null));
        Match match = matchRepository.save(Match.create(
                55103, pl, 2026, 11, home, away, stadium,
                LocalDateTime.now().plusDays(16), MatchStatus.SCHEDULED, null));

        jdbcTemplate.update(
                "INSERT INTO seats (match_id, zone_id, seat_row, seat_number, price) VALUES (?, ?, 1, 1, 40.00), (?, ?, 1, 2, 40.00), (?, ?, 1, 3, 40.00)",
                match.getId(), zone.getId(), match.getId(), zone.getId(), match.getId(), zone.getId());
        match.setPublished(true);
        matchRepository.saveAndFlush(match);

        List<Seat> seats = seatRepository.findByMatchId(match.getId(), PageRequest.of(0, 10)).getContent();
        Integer seat1 = seats.get(0).getId();
        Integer seat2 = seats.get(1).getId();

        // 1. Expired seat lock cleanup
        seatService.lockSeats(match.getId(), user1.getId(), new SeatLockRequest(List.of(seat1)));
        jdbcTemplate.update("UPDATE seats SET lock_expires_at = ? WHERE id = ?",
                LocalDateTime.now().minusMinutes(5), seat1);
        seatService.releaseExpiredSeatLocks();
        assertThat(seatRepository.findById(seat1).orElseThrow().getStatus()).isEqualTo(SeatStatus.AVAILABLE);

        // 2. Expired pending order cleanup
        seatService.lockSeats(match.getId(), user1.getId(), new SeatLockRequest(List.of(seat1)));
        OrderResponse pending = orderService.createOrder(
                user1.getId(), new CreateOrderRequest(match.getId(), List.of(seat1)));
        jdbcTemplate.update("UPDATE orders SET ordered_at = ? WHERE id = ?",
                LocalDateTime.now().minusMinutes(30), pending.id());
        orderService.cancelExpiredPendingOrders();
        Order cancelledOrder = orderRepository.findById(pending.id()).orElseThrow();
        assertThat(cancelledOrder.getStatus()).isEqualTo(OrderStatus.EXPIRED);
        assertThat(seatRepository.findById(seat1).orElseThrow().getStatus()).isEqualTo(SeatStatus.AVAILABLE);

        // 3. Expired resale reservation cleanup
        seatService.lockSeats(match.getId(), user1.getId(), new SeatLockRequest(List.of(seat2)));
        OrderResponse paid = orderService.createOrder(
                user1.getId(), new CreateOrderRequest(match.getId(), List.of(seat2)));
        orderService.pay(paid.id(),
                new AuthenticatedUser(user1.getId(), user1.getEmail(), "hash", Role.SUPPORTER),
                new PaymentRequest("cleanup-pay-1", true));
        Ticket ticket = ticketStore.findByOrderId(paid.id()).getFirst();
        ResaleListingResponse listing = resaleService.createListing(
                user1.getId(), new CreateResaleListingRequest(ticket.getId(), new BigDecimal("40.00")));
        // Simulate a listing created before the cap was introduced.
        jdbcTemplate.update("UPDATE resale_listings SET price = 60.00 WHERE id = ?", listing.id());
        assertThat(resaleService.reserveListing(listing.id(), user2.getId()).price())
                .isEqualByComparingTo("60.00");

        resaleService.payListing(listing.id(), user2.getId(), new PaymentRequest("expired-decline", false));
        jdbcTemplate.update("UPDATE resale_listings SET reserved_until = ? WHERE id = ?",
                LocalDateTime.now().minusMinutes(5), listing.id());
        assertThat(resaleService.getById(listing.id()).status()).isEqualTo(ResaleListingStatus.ACTIVE);
        resaleService.releaseExpiredReservations();

        ResaleListing released = resaleListingRepository.findById(listing.id()).orElseThrow();
        assertThat(released.getStatus()).isEqualTo(ResaleListingStatus.ACTIVE);
        assertThat(released.getBuyer()).isNull();
        assertThat(released.getPaymentReference()).isNull();
        assertThat(released.getPaymentStatus().name()).isEqualTo("NOT_ATTEMPTED");
        assertThat(ticketStore.findWithDetailsById(ticket.getId()).orElseThrow().getStatus())
                .isEqualTo(TicketStatus.FOR_SALE);
    }
}
