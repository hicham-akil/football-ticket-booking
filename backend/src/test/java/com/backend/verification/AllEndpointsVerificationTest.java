package com.backend.verification;

import com.backend.TestcontainersConfiguration;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.security.JwtService;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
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
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
class AllEndpointsVerificationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CompetitionRepository competitionRepository;
    @Autowired private StadiumRepository stadiumRepository;
    @Autowired private ZoneRepository zoneRepository;
    @Autowired private TeamRepository teamRepository;
    @Autowired private MatchRepository matchRepository;

    private User admin;
    private User seller;
    private User buyer;
    private String adminToken;
    private String sellerToken;
    private String buyerToken;

    @BeforeEach
    void setUp() {
        admin = userRepository.findByEmail("admin.e2e@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Admin", "Verify", "admin.e2e@example.com", null,
                        passwordEncoder.encode("VerifyPass123!"), Role.ADMIN)));
        seller = userRepository.findByEmail("seller.verify@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Seller", "Verify", "seller.verify@example.com", null,
                        passwordEncoder.encode("VerifyPass123!"), Role.SUPPORTER)));
        buyer = userRepository.findByEmail("buyer.verify@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Buyer", "Verify", "buyer.verify@example.com", null,
                        passwordEncoder.encode("VerifyPass123!"), Role.SUPPORTER)));

        adminToken = jwtService.generateToken(admin);
        sellerToken = jwtService.generateToken(seller);
        buyerToken = jwtService.generateToken(buyer);
    }

    @Test
    void validatesFieldsAndAllowsViteLogout() throws Exception {
        for (String path : new String[]{"/api/stadiums", "/api/matches", "/api/teams", "/api/zones",
                "/api/competitions", "/api/users"}) {
            mockMvc.perform(get(path).header("Authorization", "Bearer " + adminToken).param("sort", "unknown,desc"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.sort").isNotEmpty());
        }
        mockMvc.perform(get("/api/matches").param("from", "invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.from").isNotEmpty());
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors._form").isNotEmpty());
        mockMvc.perform(post("/api/admin/matches/1/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"zonePrices":[{"zoneId":42,"price":-1}],"maxTicketsPerUser":11}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors['zonePrices[0].price']").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.zone-42").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.maxTicketsPerUser").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.cap").isNotEmpty());
        for (String origin : new String[]{"http://localhost:5173", "http://127.0.0.1:5173"}) {
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options("/api/auth/logout")
                            .header("Origin", origin)
                            .header("Access-Control-Request-Method", "POST")
                            .header("Access-Control-Request-Headers", "Authorization, X-Refresh-Token"))
                    .andExpect(status().isOk())
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                            .string("Access-Control-Allow-Headers", org.hamcrest.Matchers.containsString("X-Refresh-Token")));
        }
    }

    @Test
    void verifyAllRemainingHttpEndpointsEndToEnd() throws Exception {
        // 1. Actuator health
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        // 2. Valid login -> 200 OK
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"seller.verify@example.com\",\"password\":\"VerifyPass123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Login successful"))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty());

        // 3. Admin GET /api/users and GET /api/users/{id}
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Users retrieved successfully"))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.page").value(0));

        mockMvc.perform(get("/api/users/" + seller.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("User retrieved successfully"))
                .andExpect(jsonPath("$.data.email").value("seller.verify@example.com"));

        // 4. CompetitionController full CRUD + 403
        mockMvc.perform(post("/api/competitions")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"E2E\",\"name\":\"E2E Cup\",\"country\":\"Morocco\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").isNotEmpty());

        MvcResult compRes = mockMvc.perform(post("/api/competitions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"E2E\",\"name\":\"E2E Cup\",\"country\":\"Morocco\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Competition created successfully"))
                .andExpect(jsonPath("$.data.code").value("E2E"))
                .andReturn();
        int compId = objectMapper.readTree(compRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        mockMvc.perform(get("/api/competitions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Competitions retrieved successfully"))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5));

        mockMvc.perform(get("/api/competitions/" + compId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Competition retrieved successfully"))
                .andExpect(jsonPath("$.data.name").value("E2E Cup"));

        mockMvc.perform(put("/api/competitions/" + compId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"E2E\",\"name\":\"E2E Super Cup\",\"country\":\"Morocco\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Competition updated successfully"))
                .andExpect(jsonPath("$.data.name").value("E2E Super Cup"));

        mockMvc.perform(delete("/api/competitions/" + compId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // 5. Stadium & Zone remaining endpoints (GET list, PUT, DELETE 204)
        MvcResult stadiumRes = mockMvc.perform(post("/api/stadiums")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Verify Stadium\",\"city\":\"Fez\",\"country\":\"Morocco\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Stadium created successfully"))
                .andReturn();
        int stadiumId = objectMapper.readTree(stadiumRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        mockMvc.perform(get("/api/stadiums"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Stadiums retrieved successfully"))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5));

        mockMvc.perform(put("/api/stadiums/" + stadiumId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Verify Stadium Updated\",\"city\":\"Fez\",\"country\":\"Morocco\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Stadium updated successfully"))
                .andExpect(jsonPath("$.data.name").value("Verify Stadium Updated"));

        MvcResult zoneRes = mockMvc.perform(post("/api/stadiums/" + stadiumId + "/zones")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Temp Zone\",\"rowCount\":1,\"seatsPerRow\":2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Zone created successfully"))
                .andReturn();
        int zoneId = objectMapper.readTree(zoneRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        mockMvc.perform(get("/api/stadiums/" + stadiumId + "/zones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Zones retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.content[0].id").value(zoneId));

        mockMvc.perform(get("/api/zones/" + zoneId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Zone retrieved successfully"))
                .andExpect(jsonPath("$.data.name").value("Temp Zone"));

        mockMvc.perform(delete("/api/zones/" + zoneId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/stadiums/" + stadiumId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // 6. Teams list & Sync endpoint
        mockMvc.perform(get("/api/teams"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Teams retrieved successfully"))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5));

        mockMvc.perform(post("/api/admin/sync/football-data")
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/sync/football-data")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.message").value("Football-data sync started"))
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        // 7. Match unpublish, Order list/detail/cancel, Ticket detail, Resale list/my/detail/pay
        Stadium s2 = stadiumRepository.save(Stadium.create("Verify Match Arena", "Kenitra", "Morocco"));
        Zone z2 = zoneRepository.save(Zone.create(s2, "Zone A", 1, 2));
        Competition pl = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(44001, "Kenitra FC", "Kenitra", "KAC", null, "Verify Match Arena", s2));
        Team away = teamRepository.save(Team.create(44002, "Tetouan FC", "Tetouan", "MAT", null, "Saniat Rmel", null));
        Match match = matchRepository.save(Match.create(
                44101, pl, 2026, 12, home, away, s2,
                LocalDateTime.now().plusDays(20), MatchStatus.SCHEDULED, null));

        mockMvc.perform(get("/api/payments/capabilities"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.sandbox").value(true));
        String pricingPath = "/api/admin/matches/" + match.getId() + "/pricing";
        mockMvc.perform(get(pricingPath).header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isForbidden());
        var preview = mockMvc.perform(get(pricingPath).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.zonePrices[0].manual").value(false))
                .andExpect(jsonPath("$.data.zonePrices[0].automaticPrice").value(350.0))
                .andReturn();
        String revision = objectMapper.readTree(preview.getResponse().getContentAsString())
                .get("data").get("revision").asString();
        var override = """
                {"pricingRevision":"%s","automaticZoneIds":[],"zonePrices":[{"zoneId":%d,"price":75}]}
                """.formatted(revision, z2.getId());
        mockMvc.perform(put(pricingPath).header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(override))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.zonePrices[0].manual").value(true))
                .andExpect(jsonPath("$.data.zonePrices[0].price").value(75.0));
        mockMvc.perform(put(pricingPath).header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(override))
                .andExpect(status().isConflict());

        // Publish then unpublish via HTTP
        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"zonePrices\":[{\"zoneId\":" + z2.getId() + ",\"price\":75.00}]}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/unpublish")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Re-publish for order/ticket/resale verification
        mockMvc.perform(post("/api/admin/matches/" + match.getId() + "/publish")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"zonePrices\":[{\"zoneId\":" + z2.getId() + ",\"price\":75.00}]}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/matches").param("teamId", home.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].stadiumId").value(s2.getId()))
                .andExpect(jsonPath("$.data.content[0].maxTicketsPerUser").value(4))
                .andExpect(jsonPath("$.data.content[0].publicationStatus").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.content[0].bookable").value(true))
                .andExpect(jsonPath("$.data.content[0].fromPrice").value(75.0))
                .andExpect(jsonPath("$.data.content[0].availableSeats").value(2));

        MvcResult seatsRes = mockMvc.perform(get("/api/matches/" + match.getId() + "/seats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Seats retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andReturn();
        JsonNode seatsNode = objectMapper.readTree(seatsRes.getResponse().getContentAsString()).get("data").get("content");
        int seat1 = seatsNode.get(0).get("id").asInt();
        int seat2 = seatsNode.get(1).get("id").asInt();

        mockMvc.perform(get("/api/matches").param("teamId", home.getId().toString())
                        .param("availableOnly","true").param("maxPrice","74.99"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content").isEmpty());
        mockMvc.perform(get("/api/matches").param("teamId", home.getId().toString())
                        .param("availableOnly","true").param("maxPrice","75"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].id").value(match.getId()));
        // Lock & Order 1 (then cancel+refund)
        mockMvc.perform(post("/api/matches/" + match.getId() + "/seats/lock")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"seatIds\":[" + seat1 + "," + seat2 + "]}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/matches/" + match.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.availableSeats").value(0))
                .andExpect(jsonPath("$.data.fromPrice").doesNotExist());

        MvcResult order1Res = mockMvc.perform(post("/api/orders")
                        .header("Idempotency-Key","first-request")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":" + match.getId() + ",\"seatIds\":[" + seat1 + "]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Order created successfully"))
                .andExpect(jsonPath("$.data.expiresAt").isNotEmpty())
                .andReturn();
        int order1Id = objectMapper.readTree(order1Res.getResponse().getContentAsString()).get("data").get("id").asInt();
        mockMvc.perform(get("/api/orders/by-request").header("Idempotency-Key","first-request")
                        .header("Authorization","Bearer " + sellerToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(order1Id));
        mockMvc.perform(get("/api/orders/by-request").header("Idempotency-Key","first-request")
                        .header("Authorization","Bearer " + buyerToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Orders retrieved successfully"))
                .andExpect(jsonPath("$.data.content[0].items[0].seatId").isNotEmpty())
                .andExpect(jsonPath("$.data.content[0].expiresAt").isNotEmpty())
                .andExpect(jsonPath("$.data.content[0].competitionCode").isNotEmpty())
                .andExpect(jsonPath("$.data.content[0].stadiumCity").isNotEmpty())
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5));

        mockMvc.perform(get("/api/orders/" + order1Id)
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Order retrieved successfully"))
                .andExpect(jsonPath("$.data.id").value(order1Id));

        mockMvc.perform(post("/api/orders/" + order1Id + "/pay")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentReference\":\"verify-o1-pay\",\"accepted\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/orders/" + order1Id + "/cancel")
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Order cancelled successfully"))
                .andExpect(jsonPath("$.data.status").value("CANCELLED"))
                .andExpect(jsonPath("$.data.paymentStatus").value("REFUNDED"));

        // Order 2 for Ticket detail + Resale full HTTP flow
        MvcResult order2Res = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchId\":" + match.getId() + ",\"seatIds\":[" + seat2 + "]}"))
                .andExpect(status().isCreated())
                .andReturn();
        int order2Id = objectMapper.readTree(order2Res.getResponse().getContentAsString()).get("data").get("id").asInt();

        mockMvc.perform(post("/api/orders/" + order2Id + "/pay")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentReference\":\"verify-o2-pay\",\"accepted\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/orders").header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content[*].items[*].seatId")
                        .value(org.hamcrest.Matchers.containsInAnyOrder(seat1, seat2)))
                .andExpect(jsonPath("$.data.content[0].expiresAt").doesNotExist())
                .andExpect(jsonPath("$.data.content[1].expiresAt").doesNotExist());

        MvcResult myTicketsRes = mockMvc.perform(get("/api/tickets/me")
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Tickets retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andReturn();
        int ticketId = objectMapper.readTree(myTicketsRes.getResponse().getContentAsString())
                .get("data").get("content").get(0).get("id").asInt();

        mockMvc.perform(get("/api/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Ticket retrieved successfully"))
                .andExpect(jsonPath("$.data.competitionName").isNotEmpty())
                .andExpect(jsonPath("$.data.stadiumCity").isNotEmpty())
                .andExpect(jsonPath("$.data.id").value(ticketId));

        // Resale: create -> public GET /api/resale & GET /api/resale/{id} -> reserve -> pay (accepted) -> GET /api/resale/me
        MvcResult listingRes = mockMvc.perform(post("/api/resale")
                        .header("Authorization", "Bearer " + sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ticketId\":" + ticketId + ",\"price\":75.00}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Resale listing created successfully"))
                .andReturn();
        int listingId = objectMapper.readTree(listingRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        ResultActions publicPage = mockMvc.perform(get("/api/resale"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale listings retrieved successfully"))
                .andExpect(jsonPath("$.data.content").isArray())
                .andExpect(jsonPath("$.data.size").value(5));

        assertPublic(publicPage, "$.data.content[*]");
        assertPublic(mockMvc.perform(get("/api/resale/" + listingId)), "$.data");

        mockMvc.perform(get("/api/resale/viewer")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/resale/viewer/" + listingId)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/resale/viewer").param("matchId", String.valueOf(match.getId()))
                        .header("Authorization", "Bearer " + sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].isSeller").value(true))
                .andExpect(jsonPath("$.data.content[0].canWithdraw").value(true))
                .andExpect(jsonPath("$.data.content[0].canReserve").value(false));
        mockMvc.perform(get("/api/resale/viewer/" + listingId)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isSeller").value(false))
                .andExpect(jsonPath("$.data.isBuyer").value(false))
                .andExpect(jsonPath("$.data.canReserve").value(true))
                .andExpect(jsonPath("$.data.canWithdraw").value(false))
                .andExpect(jsonPath("$.data.canPay").value(false));

        mockMvc.perform(get("/api/resale/" + listingId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale listing retrieved successfully"))
                .andExpect(jsonPath("$.data.competitionName").isNotEmpty())
                .andExpect(jsonPath("$.data.stadiumCity").isNotEmpty())
                .andExpect(jsonPath("$.data.originalPrice").value(75.0))
                .andExpect(jsonPath("$.data.stadiumName").isNotEmpty())
                .andExpect(jsonPath("$.data.id").value(listingId));

        mockMvc.perform(post("/api/resale/" + listingId + "/reserve")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk());

        assertPublic(mockMvc.perform(get("/api/resale/" + listingId)), "$.data");
        mockMvc.perform(get("/api/resale/viewer/" + listingId)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isBuyer").value(true))
                .andExpect(jsonPath("$.data.canPay").value(true))
                .andExpect(jsonPath("$.data.reservedUntil").isNotEmpty())
                .andExpect(jsonPath("$.data.paymentStatus").value("NOT_ATTEMPTED"));
        mockMvc.perform(get("/api/resale/viewer/" + listingId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isBuyer").value(false))
                .andExpect(jsonPath("$.data.canPay").value(false))
                .andExpect(jsonPath("$.data.reservedUntil").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.data.paymentStatus").doesNotHaveJsonPath());

        mockMvc.perform(post("/api/resale/" + listingId + "/pay")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paymentReference\":\"verify-resale-pay\",\"accepted\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Resale payment processed"))
                .andExpect(jsonPath("$.data.status").value("SOLD"))
                .andExpect(jsonPath("$.data.paymentStatus").value("ACCEPTED"));

        assertPublic(mockMvc.perform(get("/api/resale/" + listingId)
                .header("Authorization", "Bearer " + buyerToken)), "$.data");
        mockMvc.perform(get("/api/resale/viewer/" + listingId)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isBuyer").value(true))
                .andExpect(jsonPath("$.data.canPay").value(false))
                .andExpect(jsonPath("$.data.paymentStatus").value("ACCEPTED"));

        mockMvc.perform(get("/api/resale/me")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        mockMvc.perform(get("/api/resale/purchases")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("My resale purchases retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5))
                .andExpect(jsonPath("$.data.content[0].id").value(listingId))
                .andExpect(jsonPath("$.data.content[0].isBuyer").value(true))
                .andExpect(jsonPath("$.data.content[0].canPay").value(false))
                .andExpect(jsonPath("$.data.content[0].ticketId").doesNotHaveJsonPath());
    }

    private void assertPublic(ResultActions result, String path) throws Exception {
        result.andExpect(status().isOk()).andExpect(jsonPath(path + ".price").exists());
        for (String field : new String[]{"ticketId", "sellerId", "buyerId", "paymentStatus",
                "paymentReference", "reservedUntil", "paidAt", "transferredAt", "qrToken"}) {
            result.andExpect(jsonPath(path + "." + field).doesNotHaveJsonPath());
        }
    }
}
