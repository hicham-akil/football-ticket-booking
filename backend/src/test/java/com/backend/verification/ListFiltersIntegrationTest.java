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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
    @Autowired private org.springframework.jdbc.core.JdbcTemplate jdbc;
    @Autowired private com.backend.match.service.match.PricingRules pricingRules;

    @Test
    void automaticPricesRespectLeagueMinimumsEvenForLocalClubs() {
        java.util.Map.of("PL", 350, "LL", 250, "PD", 250, "BL1", 220, "SA", 200, "FL1", 150)
                .forEach((code, minimum) -> org.assertj.core.api.Assertions.assertThat(
                        pricingRules.calculate(code, 29, 88, 1, 1, 1, Zone.Category.STANDARD, 0, 0))
                        .isEqualByComparingTo(BigDecimal.valueOf(minimum)));
    }

    @Test
    void localAndImportedLaLigaCodesUseTheSameBase() {
        for (String code : List.of("LL", "PD"))
            org.assertj.core.api.Assertions.assertThat(pricingRules.calculate(code, 86, 81, 5, 5, 1,
                    Zone.Category.STANDARD, 0, 0)).isEqualByComparingTo("350");
    }

    @Test
    void publishedPopularitySeedCoversTheAuditedClubs() {
        var ratings = jdbc.queryForList(
                "SELECT rating FROM team_popularity WHERE api_id IN (29, 71, 62, 4, 66, 81, 86) ORDER BY FIELD(api_id,29,71,62,4,66,81,86)",
                Integer.class);
        org.assertj.core.api.Assertions.assertThat(ratings).containsExactly(1, 2, 3, 4, 5, 5, 5);
    }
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
    void staffPricingAndAtomicPublication() throws Exception {
        var admin = userRepository.save(User.create("Price", "Admin", "pricing@example.com", null, "hash", Role.ADMIN));
        var token = "Bearer " + jwtService.generateToken(admin);
        var venue = stadiumRepository.save(Stadium.create("Pricing Arena", "Lyon", "France"));
        var zone = zoneRepository.save(Zone.create(venue, "North", 2, 3));
        var home = teamRepository.save(Team.create(99601, "Pricing A", "A", "AAA", "/crest.svg", null, venue));
        var away = teamRepository.save(Team.create(99602, "Pricing B", "B", "BBB", null, null, null));
        var league = competitionRepository.findByCode("PL").orElseThrow();
        var time = LocalDateTime.now().plusDays(81).withNano(0);
        var first = matchRepository.save(Match.create(99603, league, 2027, 1, home, away, venue, time,
                MatchStatus.TIMED, null));
        var manager = userRepository.save(User.create("Match", "Manager", "publisher@example.com", null, "hash", Role.MANAGEMENT));
        var management = "Bearer " + jwtService.generateToken(manager);
        mockMvc.perform(get("/api/admin/matches/" + first.getId() + "/pricing").header("Authorization", management))
                .andExpect(status().isOk());
        for (String staff : List.of(token, management)) {
            for (String endpoint : List.of("/api/matches/1/seats/lock", "/api/orders", "/api/orders/1/pay",
                    "/api/resale/1/reserve", "/api/resale/1/pay")) {
                mockMvc.perform(post(endpoint).header("Authorization", staff)).andExpect(status().isForbidden());
            }
        }
        String ratings = "/api/admin/team-popularity";
        String pathToClub = ratings + "/" + home.getId();
        mockMvc.perform(put(pathToClub).header("Authorization", token).contentType("application/json")
                .content("{\"previous\":3,\"rating\":4.5}")).andExpect(status().isBadRequest());
        mockMvc.perform(get(ratings)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(ratings).header("Authorization", management))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.teams[?(@.name == 'Pricing A')].crestUrl").value(org.hamcrest.Matchers.contains("/crest.svg")))
                .andExpect(jsonPath("$.data.teams[?(@.name == 'Pricing B')].leagues[0]").value(org.hamcrest.Matchers.contains(league.getName())))
                .andExpect(jsonPath("$.data.teams[?(@.name == 'Pricing A')].rating").value(org.hamcrest.Matchers.contains(3)));
        mockMvc.perform(put(pathToClub).header("Authorization", management).contentType("application/json")
                .content("{\"previous\":3,\"rating\":5}")).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/matches/" + first.getId() + "/pricing").header("Authorization", token))
                .andExpect(jsonPath("$.data.zonePrices[0].automaticPrice").value(420.0));
        mockMvc.perform(put(pathToClub).header("Authorization", token).contentType("application/json")
                .content("{\"previous\":3,\"rating\":4}")).andExpect(status().isConflict());
        mockMvc.perform(put(pathToClub).header("Authorization", token).contentType("application/json")
                .content("{\"previous\":5,\"rating\":6}")).andExpect(status().isBadRequest());
        mockMvc.perform(put(pathToClub).header("Authorization", token).contentType("application/json")
                .content("{\"previous\":5,\"rating\":3}")).andExpect(status().isOk());
        for (int hours : new int[]{2, 4}) {
            var fixture = matchRepository.save(Match.create(99700 + hours, league, 2027, 1, home, away, venue,
                    LocalDateTime.now(java.time.ZoneOffset.UTC).plusHours(hours), MatchStatus.TIMED, null));
            mockMvc.perform(post("/api/admin/matches/" + fixture.getId() + "/publish")
                    .header("Authorization", management).contentType("application/json")
                    .content("{\"zonePrices\":[{\"zoneId\":" + zone.getId() + ",\"price\":70}]}"))
                    .andExpect(hours == 2 ? status().isConflict() : status().isOk());
        }
        var second = matchRepository.save(Match.create(99604, league, 2027, 2, away, home, venue,
                time.plusDays(1), MatchStatus.SCHEDULED, null));
        String path = "/api/admin/stadiums/" + venue.getId() + "/pricing";
        mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        String prices = """
                {"zonePrices":[{"zoneId":%d,"price":75.50}],"maxTicketsPerUser":2}
                """.formatted(zone.getId());
        mockMvc.perform(put(path).header("Authorization", token).contentType("application/json")
                .content(prices.replace("75.50", "-1"))).andExpect(status().isBadRequest());
        mockMvc.perform(put(path).header("Authorization", token).contentType("application/json")
                .content(prices)).andExpect(status().isOk());
        var result = mockMvc.perform(get(path).header("Authorization", token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.zonePrices[0].price").value(75.5)).andReturn();
        String revision = new tools.jackson.databind.ObjectMapper().readTree(result.getResponse()
                .getContentAsString()).get("data").get("revision").asString();
        String body = """
                {"matches":[{"matchId":%d,"stadiumId":%d,"kickoffAt":"%s","revision":"%s"},
                {"matchId":%d,"stadiumId":%d,"kickoffAt":"%s","revision":"%s"}]}
                """.formatted(first.getId(), venue.getId(), time, revision,
                        second.getId(), venue.getId(), time.plusDays(1), revision);
        String bulk = "/api/admin/matches/bulk-publish";
        mockMvc.perform(post(bulk).header("Authorization", token).contentType("application/json")
                .content(body.replace(time.plusDays(1).toString(), time.toString())))
                .andExpect(status().isConflict());
        org.assertj.core.api.Assertions.assertThat(seatRepository.countByMatchId(first.getId())).isZero();
        mockMvc.perform(post(bulk).header("Authorization", token).contentType("application/json").content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].seatsCreated").value(6))
                .andExpect(jsonPath("$.data[1].maxTicketsPerUser").value(2));
        mockMvc.perform(post(bulk).header("Authorization", token).contentType("application/json").content(body))
                .andExpect(status().isConflict());
        org.assertj.core.api.Assertions.assertThat(seatRepository.countByMatchId(second.getId())).isEqualTo(6);

        // A single rating edit must refresh both sides of a fixture without touching template overrides.
        mockMvc.perform(put(pathToClub).header("Authorization", management).contentType("application/json")
                .content("{\"previous\":3,\"rating\":4}")).andExpect(status().isOk());
        for (int fixtureId : List.of(first.getId(), second.getId())) {
            var pricesAfterEdit = jdbc.queryForMap(
                    "SELECT automatic_price, manual_price FROM match_zone_prices WHERE match_id=?", fixtureId);
            org.assertj.core.api.Assertions.assertThat((BigDecimal) pricesAfterEdit.get("automatic_price"))
                    .isEqualByComparingTo("385");
            org.assertj.core.api.Assertions.assertThat((BigDecimal) pricesAfterEdit.get("manual_price"))
                    .isEqualByComparingTo("75.50");
        }
    }

    @Test
    void allListEndpointsSupportOptionalCombinableFiltersWithPaginationAndSorting() throws Exception {
        User admin = userRepository.save(User.create(
                "FilterAdmin", "Alpha", "filter.admin@example.com", null, "hash", Role.ADMIN));
        User supporter1 = userRepository.save(User.create(
                "FilterFan", "Bravo", "filter.fan1@example.com", "+212612349876", "hash", Role.SUPPORTER));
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

        stadiumRepository.save(Stadium.create("Stade Louis II", "Fontvieille", "Monaco"));
        mockMvc.perform(get("/api/stadiums").param("name", "Stade Louis II"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].flagKey").value("mc"));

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

        for (String term : new String[]{" FAN1@EXAMPLE ", "612349876", "FilterFan Bravo"}) {
            mockMvc.perform(get("/api/users").param("search", term).param("role", "SUPPORTER")
                            .header("Authorization", "Bearer " + adminToken))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalElements").value(1))
                    .andExpect(jsonPath("$.data.content[0].id").value(supporter1.getId()));
        }
        mockMvc.perform(get("/api/users").param("search", "fan1")
                        .header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/stadiums").param("country", "Morocco").param("search", "CASA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].id").value(s1.getId()));
        mockMvc.perform(get("/api/stadiums").param("search", "Morocco").param("size", "1")
                        .param("page", "1").param("name", "Filter"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content[0].id").value(s2.getId()));
        mockMvc.perform(get("/api/stadiums").param("search", "%_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        for (String term : new String[]{"pl", "england", "premier"}) {
            mockMvc.perform(get("/api/competitions").param("search", term))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content[*].code", hasItem("PL")));
        }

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

        mockMvc.perform(get("/api/matches/" + m1.getId() + "/zones").param("sort", "price,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].zoneId").value(z2.getId()))
                .andExpect(jsonPath("$.data.content[1].zoneId").value(z1.getId()));
        for (String path : new String[]{"/api/teams", "/api/competitions", "/api/matches"}) {
            mockMvc.perform(get(path).param("view", "options").param("sort", "unknown,asc"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("INVALID_SORT"));
        }
        for (String path : new String[]{"/api/teams", "/api/competitions"}) {
            mockMvc.perform(get(path).param("view", "options").param("size", "1"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.size").value(1))
                    .andExpect(jsonPath("$.data.content[0].id").isNumber())
                    .andExpect(jsonPath("$.data.content[0].name").isString())
                    .andExpect(jsonPath("$.data.content[0].code").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.data.content[0].stadiumId").doesNotHaveJsonPath());
        }
        mockMvc.perform(get("/api/matches").param("view", "options").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[*].id", hasItem(m1.getId())))
                .andExpect(jsonPath("$.data.content[*].id", org.hamcrest.Matchers.not(hasItem(m2.getId()))))
                .andExpect(jsonPath("$.data.content[0].homeTeamName").isString())
                .andExpect(jsonPath("$.data.content[0].awayTeamName").isString())
                .andExpect(jsonPath("$.data.content[0].availableSeats").doesNotHaveJsonPath());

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

        for (String path : new String[]{"/api/orders", "/api/resale", "/api/resale/me",
                "/api/resale/viewer", "/api/matches/" + m1.getId() + "/seats",
                "/api/matches/" + m1.getId() + "/zones"}) {
            mockMvc.perform(get(path).param("sort", "badField,asc")
                            .header("Authorization", "Bearer " + fan1Token))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.sort").isString());
        }
        for (String path : new String[]{"/api/matches", "/api/orders", "/api/tickets/me", "/api/resale",
                "/api/matches/" + m1.getId() + "/zones"}) {
            mockMvc.perform(get(path).param("page", "214748365").param("size", "10")
                            .header("Authorization", "Bearer " + fan1Token))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.page").isString());
        }
        mockMvc.perform(get("/api/orders").param("sort", "id,asc").param("size", "1")
                        .param("page", "1").header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].id").value(pendingOrder.id()));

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

        String summary = "/api/admin/kpi/summary";
        mockMvc.perform(get(summary)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(summary).header("Authorization", "Bearer " + fan1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(summary).header("Authorization", "Bearer " + adminToken)
                        .param("from", "2027-01-02").param("to", "2027-01-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.to").isString());
        mockMvc.perform(get(summary).header("Authorization", "Bearer " + adminToken)
                        .param("to", "1970-01-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fillRate").value(0))
                .andExpect(jsonPath("$.data.topMatches").isEmpty());

        orderService.cancel(pendingOrder.id(), fan1Auth);
        resaleService.payListing(listing.id(), supporter2.getId(), new PaymentRequest("filter-resale", true));
        String day = kickoff1.toLocalDate().toString();
        mockMvc.perform(get(summary).header("Authorization", "Bearer " + adminToken)
                        .param("from", day).param("to", day))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.revenue").value(110.0))
                .andExpect(jsonPath("$.data.ticketsSold").value(1))
                .andExpect(jsonPath("$.data.fillRate").value(20.0))
                .andExpect(jsonPath("$.data.cancellations").value(1))
                .andExpect(jsonPath("$.data.cancellationRate").value(50.0))
                .andExpect(jsonPath("$.data.ticketsResold").value(1))
                .andExpect(jsonPath("$.data.resaleVolume").value(110.0))
                .andExpect(jsonPath("$.data.topMatches[0].matchId").value(m1.getId()));
    }
}
