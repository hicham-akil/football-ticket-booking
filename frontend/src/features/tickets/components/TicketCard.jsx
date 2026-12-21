import { cardLabelStyle, ticketStyle } from "../../../shared/ui/card.jsx";
import { Link, generatePath, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { MY_TICKETS_ROUTE, TICKET_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useNow } from "../../../shared/hooks/useNow.js";
import { money, date, enumLabel, matchName } from "../../../shared/lib/formatters.js";
import { qrOK } from "../../../shared/lib/rules.js";
import { canResellTicket, validTicketId } from "../model/ticketResale.js";
import { Button } from "../../../shared/ui/button.jsx";

export function TicketCard({ t, stale = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const now = useNow();
  return (
    <article className={ticketStyle}>
      <span className={cardLabelStyle}>{enumLabel(t.status)}</span>
      <h2>{matchName(t)}</h2>
      <p>
        {user.firstName} {user.lastName}
      </p>
      <p>
        {date(t.kickoffAt)} · {t.stadiumName}
      </p>
      <p>
        {t.zoneName} · {t.seatRow}/{t.seatNumber}
      </p>
      <p>{money(t.originalPrice)}</p>
      {validTicketId(t.id) && (
        <Link to={generatePath(TICKET_DETAILS_ROUTE, { id: t.id })}>Ticket details</Link>
      )}
      {stale ? (
        <p>Refresh to verify this QR code.</p>
      ) : qrOK(t) ? (
        <div className="w-fit bg-white text-legacy-qr-ink p-3 border border-solid border-legacy-qr-border">
          <QRCodeSVG value={t.qrToken} size={150} />
        </div>
      ) : (
        <p>The QR code is unavailable for this ticket status.</p>
      )}
      {!stale && canResellTicket(t, t.id, now) && (
        <Button onClick={() => navigate(MY_TICKETS_ROUTE + "?resell=" + t.id)}>
          Resell
        </Button>
      )}
    </article>
  );
}
