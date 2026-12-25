package com.backend.verification;

import com.backend.TestcontainersConfiguration;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.service.match.MatchAdminService;
import com.backend.order.dto.order.CreateOrderRequest;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.service.OrderService;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.service.ResaleService;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.repository.SeatRepository;
import com.backend.seat.service.SeatService;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.security.JwtService;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.repository.TicketStore;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@org.springframework.test.context.ActiveProfiles("sandbox")
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token=",
        "app.security.rate-limit.enabled=false"
})
@AutoConfigureMockMvc
class ListFiltersIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private StadiumRepository stadiumRepository;
    @Autowired private ZoneRepository zoneRepository;
    @Autowired private CompetitionRepository competitionRepository;
    @Autowired private TeamRepository teamRepository;
    @Autowired private MatchRepository matchRepository;
    @Autowired private MatchAdminService matchAdminService;
    @Autowired private SeatRepository seatRepository;
    @Autowired private SeatService seatService;
    @Autowired private OrderService orderService;
    @Autowired private TicketStore ticketStore;
    @Autowired private ResaleService resaleService;

    @Test
    void allListEndpointsSupportOptionalCombinableFiltersWithPaginationAndSorting() throws Exception {
        User admin = userRepository.save(User.create(
                "FilterAdmin", "Alpha", "filter.admin@example.com", null, "hash", Role.ADMIN));
        User supporter1 = userRepository.save(User.create(
                "FilterFan", "Bravo", "filter.fan1@example.com", null, "hash", Role.SUPPORTER));
        User supporter2 = userRepository.save(User.create(
                "OtherUser", "Charlie", "filter.fan2@example.com", null, "hash", Role.SUPPORTER));
        String adminToken = jwtService.generateToken(admin);
        String fan1Token = jwtService.generateToken(supporter1);
        AuthenticatedUser fan1Auth = new AuthenticatedUser(
                supporter1.getId(), supporter1.getEmail(), "hash", Role.SUPPORTER);

        // 1. Users: name, role
        mockMvc.perform(get("/api/users")
                        .param("name", "Filter")
                        .param("role", "SUPPORTER")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Users retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].email").value("filter.fan1@example.com"));

        // 2. Stadiums: name, city, country
        Stadium s1 = stadiumRepository.save(Stadium.create("Filter Grand Arena", "Casablanca", "Morocco"));
        Stadium s2 = stadiumRepository.save(Stadium.create("Filter Coastal Park", "Tangier", "Morocco"));
        mockMvc.perform(get("/api/stadiums")
                        .param("name", "Filter")
                        .param("city", "Casa")
                        .param("country", "Morocco"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Stadiums retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(s1.getId()));

        // 3. Zones: stadiumId, name (both /api/zones and /api/stadiums/{id}/zones)
        Zone z1 = zoneRepository.save(Zone.create(s1, "North VIP", 1, 3));
        Zone z2 = zoneRepository.save(Zone.create(s1, "South Stand", 1, 2));
        zoneRepository.save(Zone.create(s2, "North VIP", 1, 2));

        mockMvc.perform(get("/api/zones")
                        .param("stadiumId", String.valueOf(s1.getId()))
                        .param("name", "North"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Zones retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(z1.getId()));

        mockMvc.perform(get("/api/stadiums/" + s1.getId() + "/zones")
                        .param("name", "South"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].name").value("South Stand"));

        // 4. Competitions: country, code
        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        mockMvc.perform(get("/api/competitions")
                        .param("country", "England")
                        .param("code", "pl"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Competitions retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(pl.getId()));

        mockMvc.perform(get("/api/competitions").param("name", " PREMIER ").param("sort", "name,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].flagKey").value("gb-eng"));

        // 5. Teams: name, stadiumId
        Team home = teamRepository.save(Team.create(91001, "Filter Lions FC", "Lions", "FLN", null, s1.getName(), s1));
        Team away = teamRepository.save(Team.create(91002, "Filter Eagles FC", "Eagles", "FEG", null, s2.getName(), s2));
        mockMvc.perform(get("/api/teams")
                        .param("name", "Lions")
                        .param("stadiumId", String.valueOf(s1.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Teams retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(home.getId()));

        // 6. Matches: competitionId, teamId, status, season, date range
        LocalDateTime kickoff1 = LocalDateTime.now().plusDays(10).withNano(0);
        LocalDateTime kickoff2 = LocalDateTime.now().plusDays(30).withNano(0);
        Match m1 = matchRepository.save(Match.create(
                92001, pl, 2026, 1, home, away, s1, kickoff1, MatchStatus.SCHEDULED, null));
        Match m2 = matchRepository.save(Match.create(
                92002, pl, 2025, 2, away, home, s2, kickoff2, MatchStatus.FINISHED, null));

        matchAdminService.publish(m1.getId(), new PublishMatchRequest(
                List.of(
                        new PublishMatchRequest.ZonePrice(z1.getId(), new BigDecimal("110.00")),
                        new PublishMatchRequest.ZonePrice(z2.getId(), new BigDecimal("50.00"))
                ), 4));

        for (String term : new String[]{"lions", "EAGLES", "Grand Arena", "Casablanca", "Premier"}) {
            mockMvc.perform(get("/api/matches").param("search", term).param("teamId", home.getId().toString()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalElements").value(1))
                    .andExpect(jsonPath("$.data.content[0].flagKey").value("gb-eng"))
                    .andExpect(jsonPath("$.data.content[0].fromPrice").value(50.0));
        }
        mockMvc.perform(get("/api/matches").param("search", "No Such Team"))
                .andExpect(jsonPath("$.data.totalElements").value(0));

        DateTimeFormatter iso = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
        mockMvc.perform(get("/api/matches")
                        .param("competitionId", String.valueOf(pl.getId()))
                        .param("teamId", String.valueOf(home.getId()))
                        .param("status", "SCHEDULED")
                        .param("season", "2026")
                        .param("from", kickoff1.minusDays(1).format(iso))
                        .param("to", kickoff1.plusDays(1).format(iso)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Matches retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(m1.getId()));

        // Non-admin cannot see FINISHED matches even when filtering by status=FINISHED
        mockMvc.perform(get("/api/matches")
                        .param("teamId", String.valueOf(home.getId()))
                        .param("status", "FINISHED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        // Admin can see FINISHED matches
        mockMvc.perform(get("/api/matches")
                        .param("teamId", String.valueOf(home.getId()))
                        .param("status", "FINISHED")
                        .param("season", "2025")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(m2.getId()));

        // 7. Seats: matchId, zoneId, status
        List<Seat> seats = seatRepository.findByMatchId(m1.getId(), PageRequest.of(0, 10)).getContent();
        Integer seat1Id = seats.get(0).getId();
        Integer seat2Id = seats.get(1).getId();
        seatService.lockSeats(m1.getId(), supporter1.getId(), new SeatLockRequest(List.of(seat1Id, seat2Id)));

        mockMvc.perform(get("/api/matches/" + m1.getId() + "/seats")
                        .param("zoneId", String.valueOf(z1.getId()))
                        .param("status", SeatStatus.LOCKED.name()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Seats retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(2));

        // 8. Orders: status, paymentStatus
        OrderResponse paidOrder = orderService.createOrder(
                supporter1.getId(), new CreateOrderRequest(m1.getId(), List.of(seat1Id)));
        orderService.pay(paidOrder.id(), fan1Auth, new PaymentRequest("filter-pay-1", true));

        OrderResponse pendingOrder = orderService.createOrder(
                supporter1.getId(), new CreateOrderRequest(m1.getId(), List.of(seat2Id)));

        mockMvc.perform(get("/api/orders")
                        .param("status", "PAID")
                        .param("paymentStatus", "ACCEPTED")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Orders retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(paidOrder.id()));

        mockMvc.perform(get("/api/orders")
                        .param("status", "PENDING")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(pendingOrder.id()));

        // 9. Tickets: status, matchId
        Ticket ticket = ticketStore.findByOrderId(paidOrder.id()).getFirst();
        mockMvc.perform(get("/api/tickets/me")
                        .param("status", "VALID")
                        .param("matchId", String.valueOf(m1.getId()))
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Tickets retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(ticket.getId()));

        // 10. Resale Listings: status, matchId, price range
        ResaleListingResponse listing = resaleService.createListing(
                supporter1.getId(), new CreateResaleListingRequest(ticket.getId(), new BigDecimal("110.00")));

        mockMvc.perform(get("/api/resale")
                        .param("matchId", String.valueOf(m1.getId()))
                        .param("minPrice", "100.00")
                        .param("maxPrice", "120.00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale listings retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data.content[*].id", hasItem(listing.id())));

        // Public /api/resale must not expose non-ACTIVE listings
        mockMvc.perform(get("/api/resale")
                        .param("status", "SOLD"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        // Reserve by supporter2 and filter /api/resale/me
        resaleService.reserveListing(listing.id(), supporter2.getId());
        mockMvc.perform(get("/api/resale/me")
                        .param("status", "RESERVED")
                        .param("matchId", String.valueOf(m1.getId()))
                        .param("minPrice", "105.00")
                        .param("maxPrice", "115.00")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("My resale listings retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(listing.id()));
    }
}
