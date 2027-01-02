package com.backend.ticket.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.ticket.dto.QrValidationRequest;
import com.backend.ticket.dto.QrValidationResponse.Code;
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
    private final com.backend.match.repository.match.MatchRepository matches;
    private final AdmissionWindow window;
    private final java.time.Clock clock;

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
        var match = matches.findGuardedById(request.matchId()).orElse(null);
        if (match == null)
            return QrValidationResponse.refused(Code.MATCH_NOT_FOUND, "Match not found");
        String token = request.qrToken().trim();
        Ticket ticket = ticketStore.findByQrTokenForUpdate(token).orElse(null);
        if (ticket == null) {
            if (resaleListingRepository.existsByOldQrToken(token))
                return QrValidationResponse.refused(Code.REPLACED_QR, "Ticket QR code was replaced by a resale transfer");
            return QrValidationResponse.refused(Code.INVALID_QR, "Invalid QR code");
        }
        if (!ticket.getSeat().getMatch().getId().equals(match.getId()))
            return QrValidationResponse.refused(Code.WRONG_MATCH, "Ticket is for a different match");
        if (match.getStatus() == MatchStatus.CANCELLED)
            return outcome(ticket, Code.MATCH_CANCELLED, "Match was cancelled");
        if (ticket.getStatus() == TicketStatus.USED)
            return outcome(ticket, Code.ALREADY_USED, "Ticket already checked in");
        if (ticket.getStatus() != TicketStatus.VALID)
            return outcome(ticket, Code.TICKET_INACTIVE, "Ticket is not valid (status: " + ticket.getStatus() + ")");

        String rejection = window.rejection(match, java.time.LocalDateTime.now(clock));
        if (rejection != null) return outcome(ticket, Code.ADMISSION_DENIED, rejection);

        ticket.setStatus(TicketStatus.USED);
        ticketStore.save(ticket);
        log.info("Ticket checked in for matchId={}", match.getId());
        return outcome(ticket, Code.CHECKED_IN, "Ticket validated and checked in");
    }

    private QrValidationResponse outcome(Ticket ticket, Code code, String message) {
        var seat = ticket.getSeat();
        return new QrValidationResponse(code == Code.CHECKED_IN, message, ticket.getId(),
                seat.getMatch().getId(), seat.getZone().getName(), seat.getSeatRow(), seat.getSeatNumber(),
                ticket.getStatus(), code);
    }
}
