package com.backend.zone;

import com.backend.TestcontainersConfiguration;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.match.PublishMatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.service.match.MatchAdminService;
import com.backend.seat.repository.SeatRepository;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.service.ZoneService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="
})
@AutoConfigureMockMvc
class ZoneAndMatchIntegrationTest {

    @Autowired
    private StadiumRepository stadiumRepository;

    @Autowired
    private ZoneService zoneService;

    @Autowired
    private CompetitionRepository competitionRepository;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private MatchAdminService matchAdminService;

    @Autowired
    private SeatRepository seatRepository;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void zoneDimensionsCannotChangeOrBeDeletedOnceSeatsExistAndMatchPaginationWorks() throws Exception {
        Stadium stadium = stadiumRepository.save(Stadium.create("Test Arena", "Casablanca", "Morocco"));
        ZoneResponse zone = zoneService.createZone(stadium.getId(), new ZoneRequest(" North Stand ", 5, 10));
        assertThat(zone.name()).isEqualTo("North Stand");

        Competition competition = competitionRepository.findByCode("PL").orElseThrow();
        Team home = teamRepository.save(Team.create(9001, "Home FC", "Home", "HOM", null, "Test Arena", stadium));
        Team away = teamRepository.save(Team.create(9002, "Away FC", "Away", "AWY", null, "Other Arena", null));

        Match match = matchRepository.save(Match.create(
                99001, competition, 2026, 1, home, away, stadium,
                LocalDateTime.now().plusDays(10), MatchStatus.SCHEDULED, null
        ));

        PublishMatchResponse published = matchAdminService.publish(match.getId(), new PublishMatchRequest(
                List.of(new PublishMatchRequest.ZonePrice(zone.id(), new BigDecimal("50.00"))),
                4
        ));
        assertThat(published.seatsCreated()).isEqualTo(50);
        assertThat(seatRepository.countByMatchId(match.getId())).isEqualTo(50);

        // Renaming without changing dimensions is allowed
        ZoneResponse renamed = zoneService.updateZone(zone.id(), new ZoneRequest("North VIP", 5, 10));
        assertThat(renamed.name()).isEqualTo("North VIP");

        // Changing dimensions once seats exist -> 409 Conflict
        assertThatThrownBy(() -> zoneService.updateZone(zone.id(), new ZoneRequest("North VIP", 6, 10)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        // Deleting zone once seats exist -> 409 Conflict
        assertThatThrownBy(() -> zoneService.deleteZone(zone.id()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        // Default page size is 5
        mockMvc.perform(get("/api/matches"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Matches retrieved successfully"))
                .andExpect(jsonPath("$.data.size").value(5));

        // Match sorting & max page size capping
        mockMvc.perform(get("/api/matches")
                        .param("sort", "kickoffAt,desc")
                        .param("size", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.size").value(100))
                .andExpect(jsonPath("$.data.content[0].id").value(match.getId()));

        // Invalid sort property -> 400 Bad Request
        mockMvc.perform(get("/api/matches")
                        .param("sort", "nonExistentField,asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }
}
