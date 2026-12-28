package com.backend.stadium;

import com.backend.TestcontainersConfiguration;
import com.backend.match.entity.Team;
import com.backend.match.repository.team.TeamRepository;
import com.backend.security.JwtService;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token=",
        "app.security.rate-limit.enabled=false"
})
@AutoConfigureMockMvc
class StadiumZoneTeamIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private com.backend.stadium.repository.StadiumRepository venues;
    @Autowired private TeamRepository teamRepository;
    @Autowired private JwtService jwtService;

    private String managementToken;
    private String supporterToken;

    @BeforeEach
    void setUp() {
        User mgmt = userRepository.findByEmail("mgmt.stadium@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Mgmt", "User", "mgmt.stadium@example.com", null, "hash", Role.MANAGEMENT)));
        User sup = userRepository.findByEmail("sup.stadium@example.com")
                .orElseGet(() -> userRepository.save(User.create(
                        "Sup", "User", "sup.stadium@example.com", null, "hash", Role.SUPPORTER)));
        managementToken = jwtService.generateToken(mgmt);
        supporterToken = jwtService.generateToken(sup);
    }

    @Test
    void stadiumZoneAndTeamEndpointsEnforceRolesAndConstraints() throws Exception {
        // Supporter cannot create stadium -> 403
        mockMvc.perform(post("/api/stadiums")
                        .header("Authorization", "Bearer " + supporterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Blocked\",\"city\":\"City\",\"country\":\"Country\"}"))
                .andExpect(status().isForbidden());

        // Management creates stadium -> 201
        MvcResult stadiumRes = mockMvc.perform(post("/api/stadiums")
                        .header("Authorization", "Bearer " + managementToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Grand Stade\",\"city\":\"Tangier\",\"country\":\"Morocco\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Stadium created successfully"))
                .andExpect(jsonPath("$.data.name").value("Grand Stade"))
                .andReturn();
        int stadiumId = objectMapper.readTree(stadiumRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        // Public GET stadium -> 200
        mockMvc.perform(get("/api/stadiums/" + stadiumId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Stadium retrieved successfully"))
                .andExpect(jsonPath("$.data.city").value("Tangier"));

        // Duplicate stadium (country, name) -> 409
        mockMvc.perform(post("/api/stadiums")
                        .header("Authorization", "Bearer " + managementToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Grand Stade\",\"city\":\"Tangier\",\"country\":\"Morocco\"}"))
                .andExpect(status().isConflict());

        // Management creates zone -> 201
        MvcResult zoneRes = mockMvc.perform(post("/api/stadiums/" + stadiumId + "/zones")
                        .header("Authorization", "Bearer " + managementToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Tribune Est\",\"rowCount\":4,\"seatsPerRow\":5}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Zone created successfully"))
                .andExpect(jsonPath("$.data.totalSeats").value(20))
                .andReturn();
        int zoneId = objectMapper.readTree(zoneRes.getResponse().getContentAsString()).get("data").get("id").asInt();

        // Update zone -> 200
        mockMvc.perform(put("/api/zones/" + zoneId)
                        .header("Authorization", "Bearer " + managementToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Tribune Est VIP\",\"rowCount\":5,\"seatsPerRow\":5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Zone updated successfully"))
                .andExpect(jsonPath("$.data.totalSeats").value(25));

        // Cannot delete stadium while zone exists -> 409
        mockMvc.perform(delete("/api/stadiums/" + stadiumId)
                        .header("Authorization", "Bearer " + managementToken))
                .andExpect(status().isConflict());

        // Imported team relationships remain readable without a manual assignment API.
        Team team = teamRepository.save(Team.create(66001, "IRT Tangier", "IRT", "IRT", null, "Grand Stade", venues.findById(stadiumId).orElseThrow()));
        mockMvc.perform(patch("/api/teams/" + team.getId() + "/stadium")
                        .header("Authorization", "Bearer " + managementToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stadiumId\":" + stadiumId + "}"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(get("/api/teams/" + team.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Team retrieved successfully"))
                .andExpect(jsonPath("$.data.stadiumId").value(stadiumId))
                .andExpect(jsonPath("$.data.stadiumName").value("Grand Stade"));
    }
}
