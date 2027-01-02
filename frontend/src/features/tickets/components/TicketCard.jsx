import { TicketExport } from "./TicketExport.jsx";
import { Tag } from "lucide-react";
import { Link, generatePath, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Card } from "../../../shared/ui/card.jsx";
import { StatusBadge } from "../../../shared/ui/badge.jsx";
import { MatchTeams } from "../../../shared/ui/MatchTeams.jsx";
import { MY_TICKETS_ROUTE, TICKET_DETAILS_ROUTE } from "../../../app/routes/Routes.jsx";
import { useAuth } from "../../auth/hooks/AuthContext.jsx";
import { useNow } from "../../../shared/hooks/useNow.js";
import { seatLabel, money, kickoff } from "../../../shared/lib/formatters.js";
import { qrOK } from "../../../shared/lib/rules.js";
import { canResellTicket, validTicketId } from "../model/ticketResale.js";
import { Button } from "../../../shared/ui/button.jsx";

export function TicketCard({ t, stale = false, detail = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const now = useNow();
  const resellable = !stale && canResellTicket(t, t.id, now);

  const metaBlock = (
    <div
      className={
        detail ? "grid justify-items-start gap-2" : "grid justify-items-center gap-1.5"
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={t.status} />
        <span className="text-legend font-medium text-ink-soft">Ticket #{t.id}</span>
      </div>
      {!detail && <MatchTeams match={t} />}
      <p className="text-meta font-medium text-ink-soft">
        {user.firstName} {user.lastName}
      </p>
      <p className="text-legend text-muted-foreground">
        {kickoff(t.kickoffAt)}
        {t.stadiumName && " · " + t.stadiumName}
      </p>
      <p className="rounded-control bg-soft px-3 py-2 text-control font-semibold tabular-nums">
        {seatLabel(t)}
      </p>
      <strong className="mt-1 text-price font-extrabold tracking-price tabular-nums">
        {money(t.pricePaid ?? t.originalPrice)}
      </strong>
      {t.refundAmount != null && (
        <p className="text-meta text-success">
          Simulated refund: {money(t.refundAmount)}
        </p>
      )}
      {t.status === "VALID" && t.resaleOpen === false && (
        <p className="text-meta text-ink-soft">Resale is closed for this match.</p>
      )}
      {!detail && validTicketId(t.id) && (
        <Link
          className="text-meta font-semibold text-ink hover:text-brand"
          to={generatePath(TICKET_DETAILS_ROUTE, { id: t.id })}
        >
          Ticket details
        </Link>
      )}
      {stale ? (
        <p className="text-legend text-muted-foreground">
          Refresh to verify this QR code.
        </p>
      ) : qrOK(t) ? (
        <div
          data-slot="ticket-qr"
          className="my-2 w-fit rounded-control border border-dashed border-divider bg-canvas p-3 text-ink"
        >
          <QRCodeSVG
            value={t.qrToken}
            size={detail ? 176 : 150}
            marginSize={4}
            className="h-auto max-w-full"
            role="img"
            aria-label={`Entry QR code for ticket ${t.id}`}
          />
        </div>
      ) : (
        <p className="my-2 text-legend text-muted-foreground">
          The QR code is unavailable for this ticket status.
        </p>
      )}
      {!stale && qrOK(t) && <TicketExport ticket={t} />}
      {resellable && (
        <Button
          className={detail ? "mt-1" : "mt-auto w-full"}
          onClick={() => navigate(MY_TICKETS_ROUTE + "?resell=" + t.id)}
        >
          <Tag aria-hidden="true" />
          Resell
        </Button>
      )}
    </div>
  );

  if (detail) {
    return (
      <Card
        as="article"
        className="grid items-center gap-8 p-8 max-tablet:gap-4 max-tablet:p-4 [overflow-wrap:anywhere] min-[801px]:grid-cols-2"
      >
        <div className="grid justify-items-center">
          <MatchTeams large match={t} />
        </div>
        {metaBlock}
      </Card>
    );
  }

  return (
    <Card
      as="article"
      className="flex h-full flex-col items-center gap-2 p-5 text-center [overflow-wrap:anywhere]"
    >
      {metaBlock}
    </Card>
  );
}
