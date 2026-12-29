package com.backend.order.service;

import com.backend.match.entity.Match;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

public record BookingConfirmed(String recipient, String reference, String summary) {
    public static BookingConfirmed paid(String recipient, String reference, Match match, int count, BigDecimal total) {
        String summary = String.format(Locale.UK,
                "%s vs %s%n%s%nKickoff %s UTC%nTickets: %d%nSimulated payment%nPaid: %.2f DH%n%nOpen My tickets in FootPass for your current entry codes.",
                match.getHomeTeam().getName(), match.getAwayTeam().getName(),
                match.getStadium() == null ? "Venue to be confirmed" : match.getStadium().getName(),
                match.getKickoffAt().format(DateTimeFormatter.ofPattern("d MMM uuuu, HH:mm", Locale.UK)), count, total);
        return new BookingConfirmed(recipient, reference, summary);
    }
}
