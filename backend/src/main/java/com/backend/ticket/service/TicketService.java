package com.backend.ticket.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.ticket.dto.QrValidationRequest;
import com.backend.ticket.dto.QrValidationResponse;
import com.backend.ticket.dto.TicketResponse;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.mapper.TicketMapper;
import com.backend.ticket.repository.TicketStore;
import com.backend.user.enums.Role;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TicketService {

    private final TicketStore ticketStore;
    private final ResaleListingRepository resaleListingRepository;
    private final TicketMapper ticketMapper;

    public PagedResponse<TicketResponse> getMyTickets(Integer userId,
                                                    TicketStatus status,
                                                    Integer matchId,
                                                    Pageable pageable) {
        return PagedResponse.from(ticketStore.findByOwnerId(userId, status, matchId, pageable)
                .map(ticket -> ticketMapper.toResponse(ticket, userId)));
    }

    public TicketResponse getById(Integer ticketId, AuthenticatedUser currentUser) {
        Ticket ticket = ticketStore.findWithDetailsById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));

        boolean isPrivileged = currentUser.role() == Role.ADMIN || currentUser.role() == Role.MANAGEMENT;
        if (!isPrivileged && !ticket.getOwner().getId().equals(currentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }
        return ticketMapper.toResponse(ticket, currentUser.id());
    }

    @Transactional
    public QrValidationResponse validateQr(QrValidationRequest request) {
        String token = request.qrToken().trim();
        Ticket ticket = ticketStore.findByQrTokenForUpdate(token).orElse(null);

        if (ticket == null) {
            if (resaleListingRepository.existsByOldQrToken(token)) {
                return new QrValidationResponse(
                        false, "Ticket QR code was replaced by a resale transfer",
                        null, null, null, null, null, null
                );
            }
            return new QrValidationResponse(
                    false, "Invalid QR code",
                    null, null, null, null, null, null
            );
        }

        var seat = ticket.getSeat();
        var match = seat.getMatch();

        if (match.getStatus() == MatchStatus.CANCELLED) {
            return new QrValidationResponse(
                    false, "Match was cancelled",
                    ticket.getId(), match.getId(), seat.getZone().getName(),
                    seat.getSeatRow(), seat.getSeatNumber(), ticket.getStatus()
            );
        }

        if (ticket.getStatus() != TicketStatus.VALID) {
            return new QrValidationResponse(
                    false, "Ticket is not valid (status: " + ticket.getStatus() + ")",
                    ticket.getId(), match.getId(), seat.getZone().getName(),
                    seat.getSeatRow(), seat.getSeatNumber(), ticket.getStatus()
            );
        }

        ticket.setStatus(TicketStatus.USED);
        ticketStore.save(ticket);
        log.info("Ticket checked in via QR: ticketId={}, matchId={}", ticket.getId(), match.getId());

        return new QrValidationResponse(
                true, "Ticket validated and checked in",
                ticket.getId(), match.getId(), seat.getZone().getName(),
                seat.getSeatRow(), seat.getSeatNumber(), TicketStatus.USED
        );
    }
}
