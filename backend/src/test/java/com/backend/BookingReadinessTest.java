package com.backend;

import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.match.mapper.MatchMapper;
import com.backend.order.service.PaymentMode;
import com.backend.seat.repository.SeatRepository.Inventory;
import com.backend.stadium.entity.Stadium;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class BookingReadinessTest {
    @Test
    void onlyIsolatedTestProfilesEnableSimulation() {
        var environment = new MockEnvironment();
        var mode = new PaymentMode(environment);
        assertThat(mode.sandboxEnabled()).isFalse();
        environment.setActiveProfiles("demo");
        assertThat(mode.sandboxEnabled()).isTrue();
        environment.setActiveProfiles("sandbox", "production");
        assertThat(mode.sandboxEnabled()).isFalse();
    }

    @Test
    void readinessAndInventoryAreIndependent() {
        var mapper = new MatchMapper();
        var now = LocalDateTime.of(2027, 1, 2, 10, 0);
        var match = mock(Match.class, RETURNS_DEEP_STUBS);
        when(match.getCompetition().getCountry()).thenReturn("England");
        when(match.getStatus()).thenReturn(MatchStatus.TIMED);
        when(match.getKickoffAt()).thenReturn(now.plusHours(4));
        when(match.getStadium()).thenReturn(null);
        assertThat(mapper.toResponse(match, null, now, false).publicationStatus()).isEqualTo("NO_STADIUM");
        when(match.getStadium()).thenReturn(mock(Stadium.class));
        assertThat(mapper.toResponse(match, null, now, false).publicationStatus()).isEqualTo("NO_ZONES");
        assertThat(mapper.toResponse(match, null, now, true).publicationStatus()).isEqualTo("READY");
        assertThat(mapper.toResponse(match, null, now.plusHours(1), true).publicationStatus()).isEqualTo("CLOSED");
        when(match.isPublished()).thenReturn(true);
        var inventory = mock(Inventory.class);
        assertThat(mapper.toResponse(match, inventory, now, true).bookable()).isFalse();
        when(inventory.getAvailableSeats()).thenReturn(1L);
        assertThat(mapper.toResponse(match, inventory, now, true).bookable()).isTrue();
    }
}
