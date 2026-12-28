import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { get } from "../../../shared/api/services.js";
import { Button } from "../../../shared/ui/button.jsx";
import { ActionError } from "../../../shared/ui/ActionError.jsx";
import { useAction } from "../../../shared/hooks/useAction.js";
import { qrOK } from "../../../shared/lib/rules.js";
import { renderPass } from "../model/renderPass.js";
import { ticketPath } from "../api/ticketService.js";

export function TicketExport({ ticket }) {
  const qr = useRef(null);
  const action = useAction();
  function exportPass(print) {
    action.run(async () => {
      const fresh = await get(ticketPath(ticket.id));
      if (!qr.current) return;
      if (fresh?.id !== ticket.id || !qrOK(fresh) || fresh.qrToken !== ticket.qrToken)
        throw new Error("Ticket changed. Refresh your tickets before saving.");
      const url = await renderPass(fresh, qr.current);
      if (!qr.current) return;
      if (!print) {
        const link = document.createElement("a");
        link.download = "FootPass-" + ticket.id + ".png";
        link.href = url;
        link.click();
        return;
      }
      const frame = document.createElement("iframe");
      frame.title = "Print ticket";
      frame.className = "fixed size-0 border-0";
      document.body.append(frame);
      const photo = frame.contentDocument.createElement("img");
      photo.style.cssText = "display:block;max-width:100%;max-height:94vh;margin:auto";
      photo.onload = () => {
        frame.contentWindow.onafterprint = () => frame.remove();
        frame.contentWindow.print();
      };
      photo.src = url;
      frame.contentDocument.body.append(photo);
      setTimeout(() => frame.remove(), 120000);
    });
  }
  return (
    <div className="grid gap-2 text-center">
      <div hidden>
        <QRCodeCanvas ref={qr} value={ticket.qrToken} size={456} marginSize={4} />
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant="outline"
          disabled={action.busy}
          onClick={() => exportPass(false)}
        >
          Download PNG
        </Button>
        <Button variant="outline" disabled={action.busy} onClick={() => exportPass(true)}>
          Print ticket
        </Button>
      </div>
      <p className="text-legend text-ink-soft">
        Save before going offline. Keep the QR private and delete old copies after resale
        or cancellation.
      </p>
      <ActionError action={action} />
    </div>
  );
}
